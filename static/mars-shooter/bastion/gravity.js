// Evaluated in the existing linear HDR pass. Coordinates are relative to
// the projected world center, with the screen aspect removed before rotation.
export const gravityShader=`
uniform vec4 hole;
uniform float gravityTime;
vec3 gravity(vec3 color,float depth){
  vec2 aspect=vec2(pixel.y/pixel.x,1.);
  vec2 delta=(st-hole.xy)*aspect;
  float t=gravityTime;
  float scale=hole.z*max(.012,smoothstep(-1.38,-1.02,t)*(1.-smoothstep(-.26,0.,t)));
  float r=length(delta);
  if(t>=0.){
    float front=t*(3.2-t)*hole.z*5.;
    float ring=exp(-abs(r-front)*52.);
    float pressure=ring*exp(-t*3.2);
    vec2 uv=st+(st-hole.xy)*.19*pressure;
    vec3 burst=vec3(.55,.19,1.8)*pressure*4.+vec3(1.2,.64,2.)*exp(-t*9.-r*3.);
    return mix(color,texture2D(plate,uv).rgb,pressure)+burst;
  }
  vec2 p=mat2(.982,.189,-.189,.982)*delta/scale;
  float d=length(p);
  if(d>6.)return color;
  float front=smoothstep(hole.w-2.6,hole.w-1.14,depth);
  float pull=(1.-smoothstep(1.,5.8,d))/max(1.,d*d);
  vec2 uv=st-(st-hole.xy)*pull*.79;
  vec3 warped=texture2D(plate,uv).rgb;
  warped.b=texture2D(plate,uv+.043*pull*delta/aspect).b;
  float rim=abs(d-1.);
  float a=atan(p.y,p.x);
  float current=texture2D(wind,vec2(a*.36-clock*.45,d*.49)).r;
  vec3 violet=vec3(.48,.083,1.6),white=vec3(2.4,1.75,3.);
  vec3 halo=violet*(.27+.52*current)*exp(-rim*1.34);
  halo+=white*(1.15*exp(-rim*59.)+.22*exp(-rim*12.));
  // The back half of the disk bends over the shadow and under its lower lip.
  float bend=exp(-p.x*p.x*.71);
  float h=p.y-(p.y>0.?1.32:-1.15)*bend;
  float radius=length(vec2(p.x,h*4.6));
  float angle=atan(h*4.6,p.x);
  float spin=angle*.22+clock*.85/max(.8,radius);
  vec2 flow=vec2(spin,radius*.42);
  float gas=.62*texture2D(wind,flow).r+.38*texture2D(wind,flow*vec2(1.9,2.7)).r;
  float stripes=.62+.38*sin(46.*radius+6.*gas+clock*4.);
  float disk=(.24+gas*gas*2.3+stripes*.47)*exp(-abs(h)*4.6)*(1.-smoothstep(1.,4.4,radius));
  disk*=1.18-.53*sin(a+1.57);
  vec3 diskColor=mix(violet,white,smoothstep(.64,1.65,disk));
  float shadow=smoothstep(.956,.986,d);
  vec3 result=shadow*(warped+halo+disk*diskColor*1.7);
  result+=violet*.33*exp(-abs(d-1.14)*94.);
  return mix(color,result,front*(1.-smoothstep(4.9,6.,d)));
}`;
