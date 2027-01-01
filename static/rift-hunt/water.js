import * as T from 'three';

// The ford is shallow across its entire width. The water line is cut by the
// actual terrain. The rock lip curves out into two separate falling sheets.
export function watercourse(scene,land,uniforms,level){
  const noise=`
    float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
    float noise(vec2 p){
      vec2 f=fract(p);p=floor(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(p),hash(p+vec2(1,0)),f.x),
        mix(hash(p+vec2(0,1)),hash(p+vec2(1)),f.x),f.y);
    }
    float foam(vec2 p){return noise(p)*.55+noise(2.3*p)*.3+noise(5.1*p)*.15;}
  `;
  function material(code){
    return new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
      vertexShader:`
        varying vec3 site;varying vec2 st;
        void main(){
          site=position;st=uv;
          gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform float clock,span;
        uniform vec2 slope;
        uniform sampler2D shade;
        uniform vec4 wakes[6];
        varying vec3 site;varying vec2 st;
        ${noise}
        void main(){
          vec3 eye=normalize(cameraPosition-site);
          float fog=1.-exp(-.0008*dot(cameraPosition-site,cameraPosition-site));
          vec3 mist=vec3(.30,.42,.40);
          ${code}
          #include <colorspace_fragment>
        }`});
  }
  const current=material(`
    vec2 p=site.xz;
    float a=foam(p*vec2(2.,6.)-vec2(.2,.88)*clock);
    float b=foam(p*vec2(5.,14.)+vec2(.7,-1.6)*clock);
    vec2 wave=vec2(0.);
    float froth=0.;
    for(int i=0;i<6;i++){
      float age=clock-wakes[i].z;
      if(age<0.||age>2.25)continue;
      vec2 offset=p-wakes[i].xy-vec2(0.,age*.31);
      float r=length(offset);
      float edge=r-(.34+age*2.1)-.19*(a-.5);
      float energy=(1.-smoothstep(.05,2.25,age))*wakes[i].w;
      float ring=energy*(1.-smoothstep(.04,.58,abs(edge)));
      wave+=offset/max(.01,r)*ring*sin(19.*edge)*.26;
      froth+=ring*smoothstep(.38,.73,b)+energy*(1.-smoothstep(.23,1.46,r))*
        smoothstep(.37,.77,a)*(1.-smoothstep(.05,.93,age));
    }
    vec3 n=normalize(vec3(.32*(a-.5)+wave.x,1.,.45*(b-.5)+wave.y));
    vec3 ray=reflect(-eye,n);
    float sky=foam((p+ray.xz*7.)*.35);
    float rim=pow(1.-clamp(dot(eye,n),0.,1.),3.);
    float sun=1.-smoothstep(0.,.065,texture2D(shade,p/span+.5).r-.04);
    float star=pow(max(0.,dot(ray,normalize(vec3(.17,.24,-1.)))),140.);
    float spray=1.-smoothstep(1.,6.,length(vec2(abs(p.x)-3.,p.y+100.))+a*1.6);
    vec3 c=mix(vec3(.014,.088,.087),vec3(.068,.25,.22),a+sun*.32);
    c=mix(c,mix(vec3(.026,.068,.04),vec3(.61,.79,.84),smoothstep(.32,.78,sky)),.63*rim+.12);
    c+=vec3(1.,.79,.52)*star*(.4+1.8*sun);
    c+=vec3(.84,.93,.95)*(spray*(a+b)+froth+.25*smoothstep(.73,.84,b));
    gl_FragColor=vec4(mix(c,mist,fog),.69+.23*rim+.08*spray);
  `);
  const geometry=new T.PlaneGeometry(1,1,12,440);
  const {position,uv}=geometry.attributes;
  for(let i=0;i<position.count;i++){
    const z=uv.getY(i)*216-105;
    position.setXYZ(i,land.river(z)+(uv.getX(i)-.5)*(z< -77?18:11),.011,z);
  }
  const river=new T.Mesh(geometry,current);river.renderOrder=1;scene.add(river);
  // The rim of displaced water flares out, breaks into fingers and
  // collapses into the longer-lived rings on the river surface.
  const rim=new T.InstancedMesh(new T.PlaneGeometry(1,1,72,6),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      uniform float clock;
      uniform vec4 wakes[6];
      varying vec2 st;
      varying float alpha;
      void main(){
        vec4 w=wakes[gl_InstanceID];
        float t=(clock-w.z)/.62;
        if(t<0.||t>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
        float a=uv.x*6.2831853;
        vec2 dir=vec2(cos(a),sin(a));
        float peak=.58+.21*sin(13.*a+w.x)+.14*sin(23.*a+w.y)+.18*sin(5.*a+w.z);
        float r=.24+t*1.39+uv.y*(.26+.27*t)*peak;
        float h=4.*t*(1.-t)*uv.y*peak*w.w;
        vec3 p=vec3(w.x+dir.x*r,.012+h,w.y+dir.y*r);
        st=vec2(a*6.,uv.y-1.73*t);
        alpha=(1.-smoothstep(.29,1.,t))*(1.-smoothstep(.52,1.,uv.y)*.84);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float alpha;
      ${noise}
      void main(){
        float f=foam(st*vec2(1.35,3.));
        gl_FragColor=vec4(mix(vec3(.22,.42,.43),vec3(1.12,1.24,1.26),f),
          alpha*smoothstep(.17,.69,f));
        #include <colorspace_fragment>
      }`
  }),6);
  rim.frustumCulled=false;rim.renderOrder=3;scene.add(rim);
  const cascade=material(`
    vec2 p=st*vec2(14.,6.)-vec2(.27,4.9)*clock;
    float sheet=foam(p);
    float streak=foam(p*vec2(2.71,1.13)+clock*.47);
    float edge=abs(st.x-.5)*2.;
    float amount=1.-smoothstep(.59,.99,edge+.32*(streak-.46));
    float strands=foam(vec2(p.x*4.3,p.y*.82-clock*2.1));
    float l=.26+.81*sheet+.39*streak+.26*st.y+.27*smoothstep(.53,.82,strands);
    vec3 c=vec3(.65,.83,.97)*l*l;
    gl_FragColor=vec4(mix(c,mist,fog),amount*(.43+.76*streak));
  `);
  for(const side of [-1,1]){
    const g=new T.PlaneGeometry(1,1,20,26),{position,uv}=g.attributes;
    for(let i=0;i<position.count;i++){
      const v=uv.getY(i),u=uv.getX(i)-.5;
      const z=level.falls[1]-1.6+3.6*Math.sqrt(v)+.23*Math.sin(23*u);
      position.setXYZ(i,side*3.2+u*((side<0?4.2:3.6)+v*1.8),15.2-15.6*v,z);
    }
    const mesh=new T.Mesh(g,cascade);mesh.renderOrder=2;scene.add(mesh);
  }
  const spray=material(`
    float r=length(st-.5)*2.;
    float m=foam(site.xy*vec2(.53,.68)+vec2(.18,-.63)*clock);
    float droplets=foam(site.xy*vec2(7.,4.)+vec2(-.72,1.6)*clock);
    float glint=smoothstep(.68,.87,droplets);
    vec3 sunlit=mix(vec3(.62,.89,.97),vec3(1.58,1.15,.61),smoothstep(1.,4.,site.y));
    vec3 sprayColor=mix(sunlit,mist,.71*fog)+vec3(.94,.85,.6)*glint;
    gl_FragColor=vec4(sprayColor,max(0.,1.-r)*m*(.83+.81*glint));
  `);
  for(let i=-3;i<=3;i++){
    const g=new T.PlaneGeometry(9,7).translate(2*i,1.16,-99+.68*Math.cos(i*4));
    const mesh=new T.Mesh(g,spray);mesh.renderOrder=3;scene.add(mesh);
  }
  return t=>{rim.visible=uniforms.wakes.value.some(w=>t-w.z<.62);};
}
