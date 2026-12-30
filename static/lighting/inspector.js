import * as T from '../nuclear-tank-mobile/vendor/three.module.js';

// Each scene owns its clock and uniforms. The inspector owns no simulation.
export function inspector({renderer,scene,config,layers,modes,depth,volume,targets=[],dock='',onOpen}){
  const original={...config};
  const host=document.createElement('div');
  host.id='lightingInspector';
  document.body.append(host);
  const root=host.attachShadow({mode:'open'}),$=id=>root.getElementById(id);
  root.innerHTML=`
    <style>
      :host{position:fixed;inset:0;pointer-events:none;z-index:12;color:#fbf3e2;font:13px/1.4 system-ui,sans-serif}
      *{box-sizing:border-box}
      [hidden]{display:none!important}
      button,select{font:inherit;color:inherit;background:#111922ed;border:1px solid #f7e8c843;padding:8px 11px;border-radius:5px;cursor:pointer}
      button:hover,button:focus-visible,select:focus-visible{background:#ffe5ab;color:#1c2023}
      #toggle,section{position:absolute;right:max(14px,env(safe-area-inset-right));pointer-events:auto}
      #toggle{top:16px;${dock}padding:11px 14px}
      section{top:12px;width:min(297px,94vw);max-height:calc(100dvh - 24px);overflow:auto;background:#101721f5;border:1px solid #ffeaca4d;box-shadow:0 16px 56px #0005;border-radius:10px;padding:14px;overscroll-behavior:contain}
      header,label,.row{display:flex;align-items:center;justify-content:space-between;gap:7px}
      header{font:21px Georgia;margin-bottom:10px}
      #stats{font:12px/1.6 ui-monospace,monospace;color:#e4c28a;white-space:pre-line}
      label{min-height:32px;cursor:pointer}
      .row{margin:8px 0}
      .row>*{flex:1}
      select{width:61%;padding:6px}
      input{accent-color:#ffc068}
      input[type=checkbox]{width:17px;height:17px}
      input[type=range]{width:53%}
      #layers{display:grid;grid-template-columns:1fr 1fr;gap:0 9px;padding:6px 0;border-block:1px solid #ffffff22;margin:7px 0}
      #layers label{flex-direction:row-reverse;justify-content:end;font-size:12px;gap:2px}
      #split{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
      #note{color:#b3c3ca;font-size:12px}
    </style>
    <canvas id="split" hidden></canvas>
    <button id="toggle" title="Lighting inspector (I)">Inspect · I</button>
    <section hidden id="panel" aria-label="Lighting inspector">
      <header>Lighting inspector<button id="close" aria-label="Close inspector">✕</button></header>
      <div id="stats"></div>
      <label>View<select id="mode">${modes.map(n=>`<option>${n}</option>`).join('')}</select></label>
      <label>Pixels<select id="quality"><option>Auto</option><option>Low</option><option>High</option></select></label>
      <label>Exposure <output id="ev"></output><input id="exposure" type="range" min=".2" max="2.5" step=".05"></label>
      <div id="layers"></div>
      <label>Freeze animation<input type="checkbox" id="freeze"></label>
      <div class="row"><button id="save">Capture A</button><button id="compare" disabled>Compare B</button></div>
      <label id="wipe" hidden>Split A / B<input id="cut" type="range" value="50"></label>
      <div id="note">Capture A freezes the scene and locks the camera. Change a layer, then compare B.</div>
      <div class="row"><button id="download">Save PNG</button><button id="reset">Reset</button></div>
    </section>`;
  const panel=$('panel'),split=$('split'),canvas=renderer.domElement;
  // Leave the game canvas as the only capture surface outside comparison mode.
  split.remove();
  const samples=[];
  let previous=0,last=0,capture=false,download=false,locked=false;
  for(const [key,label] of Object.entries(layers)){
    const row=document.createElement('label'),input=document.createElement('input');
    input.type='checkbox';input.id=key;row.append(label,input);$('layers').append(row);
    input.onchange=()=>config[key]=Number(input.checked);
  }
  function controls(){
    for(const key of Object.keys(layers))$(key).checked=!!config[key];
    $('mode').selectedIndex=config.mode;
    $('quality').value=config.quality;
    $('exposure').value=config.exposure;
    $('ev').value=config.exposure.toFixed(2);
    $('freeze').checked=config.freeze;
  }
  controls();
  $('mode').onchange=()=>config.mode=$('mode').selectedIndex;
  $('quality').onchange=()=>config.quality=$('quality').value;
  $('exposure').oninput=()=>{config.exposure=Number($('exposure').value);$('ev').value=config.exposure.toFixed(2);};
  function clear(){
    split.hidden=$('wipe').hidden=true;
    split.remove();split.width=split.height=1;
    $('compare').disabled=true;
    $('compare').textContent='Compare B';
    $('save').textContent='Capture A';
    $('note').textContent='Capture A freezes the scene and locks the camera. Change a layer, then compare B.';
    locked=false;capture=false;
  }
  $('freeze').onchange=()=>{config.freeze=$('freeze').checked;if(!config.freeze)clear();};
  $('save').onclick=()=>{
    if(locked){clear();config.freeze=false;controls();return;}
    config.freeze=locked=capture=true;controls();
    $('note').textContent='Camera locked. Release to resume the walk.';
    $('save').textContent='Release';
  };
  $('cut').oninput=()=>split.style.clipPath=`inset(0 ${100-Number($('cut').value)}% 0 0)`;
  $('compare').onclick=()=>{
    split.hidden=$('wipe').hidden=!split.hidden;
    if(split.hidden)split.remove();else root.prepend(split);
    $('compare').textContent=split.hidden?'Compare B':'Hide split';$('cut').oninput();
  };
  $('download').onclick=()=>download=true;
  $('reset').onclick=()=>{clear();Object.assign(config,original);controls();};
  function toggle(){
    panel.hidden=!panel.hidden;
    $('toggle').hidden=!panel.hidden;
    if(!panel.hidden){onOpen?.();controls();}
  }
  $('toggle').onclick=$('close').onclick=toggle;
  addEventListener('keydown',e=>{
    if(host.hidden)return;
    if(e.code==='KeyI'||(e.code==='Escape'&&!panel.hidden)){
      e.stopImmediatePropagation();
      if(!e.repeat)toggle();
    }else if(e.target===host&&['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Space','Enter'].includes(e.code)){
      e.stopImmediatePropagation();
    }
  },true);
  addEventListener('resize',()=>{if(locked){clear();config.freeze=false;controls();}});

  // Show the actual depth texture or the decoded street volume, with X along
  // the horizontal axis and Z along the vertical axis of each probe slice.
  const screen=new T.Camera();
  let quad;
  function debug(){
    const name=modes[config.mode];
    if(!['Depth map','Probe grid','Sun map','Sky map'].includes(name))return;
    if(!quad){
      quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
        depthWrite:false,depthTest:false,
        uniforms:{source:{value:null},kind:{value:0},grid:{value:volume}},
        vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:`
          varying vec2 st;
          uniform sampler2D source;
          uniform int kind;
          ${volume?'uniform highp sampler3D grid;':''}
          void main(){
            vec3 c=texture2D(source,st).rgb;
            if(kind==0)c=vec3(pow(c.x,34.));
            if(kind==1)c=vec3(c.x*2.);
            if(kind==2)c=vec3(dot(c.rg,vec2(256.,1.))/257.);
            ${volume?`if(kind==3){
              vec2 v=st*vec2(3.,2.);
              float y=floor(v.x)+3.*floor(v.y);
              vec4 e=texture(grid,vec3(fract(v.x),(y+.5)/6.,fract(v.y)));
              c=vec3(e.x+e.y+e.z,e.y*.51+e.x*.66+e.w,e.w+e.z*.51)*1.5;
            }`:''}
            gl_FragColor=vec4(c,1.);
          }`
      }));
      quad.frustumCulled=false;
    }
    const us=quad.material.uniforms;
    us.source.value=name==='Sky map'?depth.sky:depth.sun||depth;
    us.kind.value=name==='Probe grid'?3:name==='Sun map'?(depth.packed?2:1):name==='Sky map'?4:0;
    renderer.setRenderTarget(null);renderer.render(quad,screen);
  }

  // Approximate resident texture bytes from real image sizes and render targets.
  function memory(){
    const seen=new Set();
    let bytes=0;
    function add(tex){
      if(!tex?.isTexture||seen.has(tex))return;
      seen.add(tex);
      const img=tex.image,face=tex.isCubeTexture?img?.[0]?.image||img?.[0]:img;
      if(!face?.width)return;
      const bpp=tex.type===T.HalfFloatType?8:tex.type===T.FloatType?16:4;
      bytes+=face.width*face.height*(face.depth||1)*bpp*(tex.isCubeTexture?6:1)*(tex.generateMipmaps?4/3:1);
    }
    scene.traverse(node=>{
      for(const m of [].concat(node.material||[])){
        for(const key of ['map','normalMap','roughnessMap','envMap','aoMap','emissiveMap'])add(m[key]);
        for(const entry of Object.values(m.uniforms||{}))add(entry.value);
      }
    });
    for(const t of targets){add(t.texture);add(t.depthTexture);}
    return (bytes/1048576).toFixed(1);
  }
  function end(now){
    debug();
    if(capture){
      split.width=canvas.width;split.height=canvas.height;
      split.getContext('2d').drawImage(canvas,0,0);capture=false;
      $('compare').disabled=false;
    }
    if(download){
      const image=document.createElement('canvas');image.width=canvas.width;image.height=canvas.height;
      const ctx=image.getContext('2d');ctx.drawImage(canvas,0,0);
      if(!split.hidden){
        ctx.beginPath();ctx.rect(0,0,image.width*Number($('cut').value)/100,image.height);
        ctx.clip();ctx.drawImage(split,0,0,image.width,image.height);
      }
      const a=document.createElement('a');a.download=location.pathname.slice(1)+'-light.png';
      a.href=image.toDataURL();a.click();download=false;
    }
    if(previous&&now>previous){samples.push(now-previous);if(samples.length>120)samples.shift();}
    previous=now;
    if(!panel.hidden&&now-last>450&&samples.length){
      last=now;
      const r=renderer.info.render,sorted=[...samples].sort((a,b)=>a-b);
      const q=v=>sorted[Math.floor(sorted.length*v)].toFixed(1);
      $('stats').textContent=`${canvas.width} × ${canvas.height} · ~${memory()} MiB textures
${q(.5)} ms median · ${q(.95)} ms p95
${r.calls} draws · ${r.triangles.toLocaleString()} triangles`;
    }
  }
  return {end,get locked(){return locked;},visible(yes){host.hidden=!yes;}};
}
