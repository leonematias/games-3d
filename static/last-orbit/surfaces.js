import * as T from 'three';

// Paint the fabrication seams and wear at the size of a single repeating section.
export function surfaces(texture,sector){
  let seed=17;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const rect=(c,color,...args)=>{c.fillStyle=color;c.fillRect(...args);};
  function stripe(c,x,y,w,h){
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
    rect(c,'#14171b',x,y,w,h);
    c.transform(1,0,-.65,1,x,y);
    for(let i=0;i<w+h;i+=h*1.48)rect(c,'#eaac3c',i,0,h*.71,h);
    c.restore();
  }
  function grille(c,x,y,w,h){
    rect(c,'#6f818b',x-3,y-3,w+6,h+6);
    rect(c,'#081016',x,y,w,h);
    for(let i=5;i<w;i+=9)rect(c,'#394653',x+i,y,3,h);
    for(let j=4;j<h;j+=14){
      rect(c,'#34404b',x,y+j,w,4);rect(c,'#80919b',x,y+j,w,1);
    }
  }
  function age(c,w,h,dirt){
    const g=c.createLinearGradient(0,0,0,h);
    for(const [f,a] of [[0,.49],[.06,.04],[.5,0],[.9,.07],[1,.7]])g.addColorStop(f,'rgba(0,5,10,'+a+')');
    rect(c,g,0,0,w,h);
    for(let i=0;i<w*h/24;i++){
      const x=rand()*w,y=rand()*h;
      rect(c,i%2?'#00070f33':'#caddff25',x,y,rand()**8*47+1,rand()*2.4);
      if(i%6===0)rect(c,'#1714171c',x,y,rand()*3,rand()**8*93);
    }
    for(let i=0;i<900;i++){
      const x=rand()*w,y=rand()*h,r=rand()**5*13+1;
      for(let j=0;j<r*2;j++)rect(c,dirt,x+rand()*r*3,y+rand()*r,rand()*3,rand()*4);
    }
  }
  function panel(c,x,y,w,h,base){
    rect(c,'#0c1116',x,y,w,h);rect(c,'#909da4',x+4,y+4,w-8,h-8);
    rect(c,base,x+5,y+6,w-10,h-10);
    for(const a of [x+14,x+w-14])for(const b of [y+16,y+h-16]){
      rect(c,'#abb7be',a-4,b-4,8,9);rect(c,'#161e22',a-4,b-4,8,7);
    }
  }
  const deck=texture(1024,1024,c=>{
    for(let j=0;j<3;j++)for(let i=0;i<2;i++){
      const x=i*512,y=j*341;
      panel(c,x,y,512,341,(i+j)%2?'#687886':'#74818b');
      for(const a of [x+36,x+398]){
        rect(c,'#212b32',a,y+19,78,13);rect(c,'#8795a1',a+1,y+21,76,3);
      }
      for(let k=0;k<6;k++)rect(c,'#a7b3b3',x+37+k*17,y+307,8,8);
      rect(c,'#273039',x+395,y+276,85,36);rect(c,'#adbbc3',x+395,y+277,85,2);
      rect(c,'#52626a',x+404,y+282,67,16);
    }
    age(c,1024,1024,'#171d266f');
    for(let i=0;i<500;i++)rect(c,'#0409120c',rand()*1024,0,rand()*20,1024);
  });
  const walkway=texture(512,1024,c=>{
    for(let j=0;j<4;j++){
      panel(c,0,j*256,512,256,'#777e83');
      grille(c,54,22+j*256,311,212);
    }
    rect(c,'#f6ad2b',425,0,39,1024);
    for(let j=0;j<11;j++)rect(c,'#ffcb58',404,j*94,8,66);
    stripe(c,0,0,512,48);age(c,512,1024,'#201f1cc4');
  });
  const side=texture(1024,1024,c=>{
    panel(c,0,0,1024,1024,'#636f78');
    for(const x of [36,899]){
      panel(c,x,26,89,960,'#3e4a53');
      for(let j=0;j<12;j++)rect(c,'#121821',x+19,76+j*72,52,18);
    }
    for(const y of [26,576]){
      panel(c,140,y,744,y===26?540:418,y===26?'#84909a':'#657481');
      rect(c,'#24303c',209,y+39,162,14);
      rect(c,'#e3e7e8',210,y+39,97,6);
      grille(c,609,y+40,217,79);
      for(let i=0;i<10;i++)rect(c,'#202a32',208+i*18,y+66,11,6);
    }
    stripe(c,152,942,269,30);age(c,1024,1024,'#1c21288a');
  });
  const number=texture(1024,1024,c=>{
    panel(c,0,0,1024,1024,'#385064');
    c.save();c.scale(.8,1);c.font='900 810px Helvetica,Arial';c.fillStyle='#e0e1d7';
    c.fillText('03',296,766);c.restore();
    c.fillStyle='#e3ebec';c.font='bold 54px Helvetica';for(const [i,word] of ['CARGO','HOLD','03'].entries())c.fillText(word,43,564+i*58);
    rect(c,'#ed9f29',0,841,1024,51);stripe(c,0,841,241,51);
    for(const x of [213,609,940])rect(c,'#142431',x,0,5,1024);
    for(const y of [104,512,930])rect(c,'#132331',0,y,1024,5);
    age(c,1024,1024,'#12202fd9');
  });
  const pod=texture(512,512,c=>{
    panel(c,0,0,512,512,'#bc4a16');panel(c,37,37,438,438,'#c1531f');
    c.save();c.translate(256,245);c.rotate(-.47);c.strokeStyle=c.fillStyle='#f2cfa7';c.lineWidth=9;
    c.beginPath();c.arc(0,0,74,0,2*Math.PI);c.stroke();
    c.beginPath();c.ellipse(0,0,135,19,0,0,2*Math.PI);c.stroke();c.restore();
    stripe(c,61,60,148,35);stripe(c,302,419,149,35);
    c.fillStyle='#251d17';c.font='bold 20px monospace';c.fillText('M  //  082',66,445);
    age(c,512,512,'#362920ae');
  });
  const bayDoor=texture(512,1024,c=>{
    for(let j=0;j<3;j++){
      panel(c,0,j*342,512,342,'#6b777e');panel(c,43,j*342+30,426,282,j===1?'#c55f21':'#374550');
      if(j!==1)grille(c,120,j*342+60,270,114);
    }
    stripe(c,0,212,512,55);stripe(c,0,802,512,55);
    c.fillStyle='#ece3d0';c.font='900 170px Helvetica';c.fillText(sector,159,570);
    age(c,512,1024,'#1b2026bb');
  });
  return {deck,walkway,side,number,pod,bayDoor};
}

// A low resolution mirrored camera supplies the grazing reflections on the deck.
// The reflection camera is below the floor, so one-sided floor panels disappear.
export function deckReflection(scene,texture){
  const mirror=new T.PerspectiveCamera(),target=new T.WebGLRenderTarget(576,324,{type:T.UnsignedByteType});
  const noise=texture(512,512,c=>{
    for(let i=0;i<60000;i++){
      c.fillStyle=i%2?'#68686899':'#bababa99';
      c.fillRect(Math.random()*512,Math.random()*512,Math.random()*11,Math.random()*3);
    }
  });
  noise.wrapS=noise.wrapT=T.RepeatWrapping;
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{reflection:{value:target.texture},wear:{value:noise},fade:{value:1}},
    vertexShader:`
      varying vec4 clip;
      varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        clip=projectionMatrix*viewMatrix*vec4(world,1.);
        gl_Position=clip;
      }`,
    fragmentShader:`
      uniform sampler2D reflection,wear;
      uniform float fade;
      varying vec4 clip;
      varying vec3 world;
      void main(){
        vec2 screen=clip.xy/clip.w*vec2(-.5,.5)+.5;
        float m=texture2D(wear,world.xz*.19).r;
        float n=texture2D(wear,world.zx*.036).r;
        float glancing=1.-normalize(cameraPosition-world).y;
        vec3 color=texture2D(reflection,screen+vec2(m-.28,n-.28)*vec2(.009,.037)).rgb;
        gl_FragColor=vec4(color,fade*(.052+.31*glancing*glancing)*(.48+1.4*m));
        #include <colorspace_fragment>
      }`
  });
  const surface=new T.Mesh(new T.PlaneGeometry(32,60),material);
  surface.position.set(0,.017,-30);surface.rotation.x=-Math.PI/2;scene.add(surface);
  const flipY=new T.Matrix4().makeScale(1,-1,1),flipX=new T.Matrix4().makeScale(-1,1,1);
  mirror.matrixAutoUpdate=false;
  return (renderer,camera)=>{
    const {y,z}=camera.position;
    surface.visible=false;
    if(z>7||y>13)return;
    mirror.matrix.copy(flipY).multiply(camera.matrixWorld).multiply(flipX);
    mirror.matrixWorldNeedsUpdate=true;
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,mirror);
    renderer.setRenderTarget(null);
    material.uniforms.fade.value=Math.min(1,(13-y)/4,(7-z)/2);
    surface.visible=true;
  };
}
