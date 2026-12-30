import * as T from 'three';

export const skyCode=`
  uniform vec3 sun,key,sky,direct;
  uniform float day,stars,clouds,sunWeight,moonWeight;
  float randomAt(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float valueNoise(vec2 p){
    vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(randomAt(a),randomAt(a+vec2(1,0)),f.x),
      mix(randomAt(a+vec2(0,1)),randomAt(a+1.),f.x),f.y);
  }
  float fbm(vec2 p){
    float t=0.,w=.55;
    for(int j=0;j<6;j++){
      t+=valueNoise(p)*w;
      p=mat2(1.57,1.32,-1.32,1.57)*p+3.3;w*=.49;
    }
    return t;
  }
  vec3 horizon(vec3 d){
    float alignment=max(0.,dot(sun,d));
    vec3 edge=mix(vec3(.018,.046,.103),vec3(.51,.84,1.29),day);
    float twilight=exp(-abs(sun.y)*4.);
    edge=mix(edge,vec3(1.77,.36,.073),twilight*(.32+.68*alignment));
    float glow=pow(alignment,18.)*exp(-abs(sun.y)*5.);
    return mix(sky,edge,exp(-max(0.,d.y)*4.5))+vec3(1.19,.359,.076)*glow;
  }`;

// Polar rows get farther apart with distance. Layer broken ridges with a
// decreasing wavelength so the silhouette also holds up while walking.
function ranges(){
  const {floor,sin,cos,abs}=Math;
  const hash=(x,y)=>{const n=sin(x*57.13+y*113.51)*45758.54;return n-floor(n);};
  const mix=(a,b,t)=>a+(b-a)*t*t*(3-2*t);
  function noise(x,z){
    const a=floor(x),b=floor(z);
    return mix(mix(hash(a,b),hash(a+1,b),x-a),mix(hash(a,b+1),hash(a+1,b+1),x-a),z-b);
  }
  const cols=1280,rows=206;
  const geom=new T.PlaneGeometry(1,1,cols,rows);
  const pos=geom.attributes.position;
  for(let j=0;j<=rows;j++){
    const r=13+11*(Math.exp(j/rows*4.47)-1);
    for(let i=0;i<=cols;i++){
      const a=i*2*Math.PI/cols,x=sin(a)*r,z=cos(a)*r;
      const scale=1/(r*.52);
      let u=x*scale+Math.log(r)*1.81,v=z*scale-Math.log(r)*.81;
      let amp=1,h=0;
      for(let k=0;k<8;k++){
        const b=noise(u,v);
        h+=(.55*b+.45*(1-abs(b*2-1))-.54)*amp; amp*=.517;
        const t=u*1.73+v*1.14;
        v=v*1.73-u*1.14;u=t;
      }
      const slope=-.68+.656*(1-Math.exp(-r/114));
      const ridge=h*.243+.033*sin(6*a+2.1);
      const valley=.186*Math.exp((cos(a+2.1)-1)*10);
      const peak=(dir,w)=>Math.max(0,1-Math.sqrt(2*(1-cos(a-dir)))/w);
      const massif=.25*peak(-2.56,.44)+.16*peak(-1.51,.37)+.22*peak(-.724,.6)
        +.21*peak(.14,.53)+.22*peak(1.35,.85)+.22*peak(2.83,.58);
      pos.setXYZ(j*(cols+1)+i,x,r*(slope+ridge-valley+massif),z);
    }
  }
  geom.computeVertexNormals();
  return geom;
}
export function horizon(scene,u){
  const range=new T.Mesh(ranges(),new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:u,
    vertexShader:`varying vec3 p,N;
      void main(){p=position;N=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:skyCode+`
      uniform float clock,skyWeight;
      uniform sampler2D rock;
      varying vec3 p,N;
      void main(){
        vec3 d=normalize(p-cameraPosition),n=normalize(N);
        if(n.y<0.)n=-n;
        vec3 face=normalize(cross(dFdx(p),dFdy(p)));
        if(face.y<0.)face=-face;
        n=normalize(n+face*.45);
        float r=length(p);
        vec2 q=(p.xz+p.y*vec2(.36,.52))*.056;
        float strata=texture2D(rock,q).g;
        float rough=valueNoise(q*1.7);
        float snow=smoothstep(-.081,.081,n.y-.787+.007*clamp(p.y,-45.,35.)+.24*(rough-.5)+.69*(strata-.12));
        float lit=max(dot(n,key),0.);
        float shade=smoothstep(-.06,.34,lit+key.y*.42-.21+rough*.13);
        vec3 soil=vec3(.188,.156,.145)*(.28+3.65*strata);
        vec3 base=mix(soil,vec3(.84,.891,.98)*(.78+.29*rough),snow);
        vec3 col=base*(direct*lit*shade+skyWeight*mix(vec3(.025,.053,.106),vec3(.25,.438,.81),day)*(.38+.63*n.y));
        float haze=1.-exp(-r*.00093);
        col=mix(col,horizon(d)*.68,haze);
        gl_FragColor=vec4(col,1.);
      }`
  }));
  scene.add(range);
  const sky=new T.Mesh(new T.SphereGeometry(1310,48,32),new T.ShaderMaterial({
    uniforms:u,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
    fragmentShader:skyCode+`
      uniform float clock,skyWeight;
      varying vec3 ray;
      float field(vec2 q,float density){
        vec2 p=q*density;
        vec2 a=floor(p);
        float v=randomAt(a);
        vec2 offset=vec2(randomAt(a+7.),randomAt(a+19.))*.68+.16;
        float r=length(fract(p)-offset);
        return smoothstep(.94,1.,v)*exp(-r*r*210.)*2.;
      }
      void main(){
        vec3 d=normalize(ray);
        float angle=length(d-sun),opposite=length(d+sun);
        vec3 c=horizon(d);
        c+=sunWeight*vec3(1.,.66,.35)*day*(.012/(.003+angle*angle)+23.*(1.-smoothstep(.016,.017,angle)));
        float night=1.-smoothstep(-.31,-.075,sun.y);
        if(night>.0){
          vec2 q=vec2(atan(d.z,d.x),asin(d.y))+vec2(clock*.00083,0.);
          float belt=exp(-16.*abs(dot(d,normalize(vec3(.45,.64,-.64)))));
          float galaxy=pow(fbm(q*5.1),3.)*belt;
          c+=stars*night*(vec3(.21,.19,.245)*galaxy+vec3(.83,.914,1.)*
            (field(q,91.)+.71*field(q,172.)+belt*field(q,255.)));
          float moon=1.-smoothstep(.021,.023,opposite);
          float crater=fbm(d.xz*166.);
          c+=night*moonWeight*vec3(.73,.846,1.)*(moon*(.69+crater*1.7)+.0021/(.004+opposite*opposite));
        }
        if(d.y>.007&&clouds>.0){
          vec2 uv=d.xz/(d.y+.056);
          float cloud=smoothstep(.52,.78,fbm(uv*vec2(.53,.93)+clock*.009));
          vec3 edge=mix(vec3(.033,.061,.112),vec3(1.,.913,.82),day);
          edge+=vec3(1.27,.36,.13)*exp(-abs(sun.y)*5.);
          c=mix(c,edge*(.49+.51*cloud),cloud*.58*clouds*smoothstep(.01,.16,d.y));
        }
        gl_FragColor=vec4(c,1.);
      }`
  }));
  scene.add(sky);
}
