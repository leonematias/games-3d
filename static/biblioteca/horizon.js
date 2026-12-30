import * as T from 'three';

// Trace the globe analytically so its limb stays smooth at phone resolution.
// The local camera follows the ship. The distant camera tracks the sunrise
// as it climbs, pointing down by the changing depression of the horizon.
export function horizon(scene, clock, maps) {
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { clock, day: { value: maps.day }, clouds: { value: maps.clouds } },
      depthWrite: false,
      vertexShader: `
      varying vec2 slope;
      varying float aspect;
      varying vec3 worldRay;
      void main(){
        slope=position.xy/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        aspect=projectionMatrix[1][1]/projectionMatrix[0][0];
        worldRay=vec3(slope,-1.)*mat3(viewMatrix);
        gl_Position=vec4(position.xy,1.,1.);
      }`,
      fragmentShader: `
      varying vec2 slope;
      varying float aspect;
      varying vec3 worldRay;
      uniform sampler2D day,clouds;
      uniform float clock;
      float hash(vec2 p){
        vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      float stars(vec2 p){
        vec2 id=floor(p);
        float flux=hash(id);
        vec2 d=fract(p)-.2-.6*vec2(hash(id+23.1),hash(id-31.4));
        return smoothstep(.72,1.,flux)*exp(-dot(d,d)*310.);
      }
      mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
      void main(){
        float climb=smoothstep(54.,63.,clock);
        float noon=smoothstep(48.65,49.35,clock);
        float orbit=smoothstep(57.,69.,clock);
        vec2 p=rot(.12*climb)*slope;
        float h=p.y+.09;
        vec3 sky=mix(vec3(.83,.811,.79),vec3(.37,.57,.79),smoothstep(-.06,.32,normalize(worldRay).y));
        vec3 blue=mix(vec3(.99,.893,.744),vec3(.126,.36,.63),smoothstep(-.24,.39,h));
        sky=mix(sky,blue,noon);
        if(clock>54.){
          float radius=1.005+.19*orbit;
          float angle=acos(1./radius);
          vec3 ray=normalize(vec3(p,-1.));
          ray.yz=rot(-angle+.04+.072*orbit)*ray.yz;
          float impact=1.-radius*radius*(1.-ray.y*ray.y);
          float limb=asin(clamp(ray.y,-1.,1.))+angle;
          vec2 pos=p+vec2(.055*orbit,-.067*orbit);
          float galaxy=exp(-abs(pos.y-.57*pos.x-.08)*6.);
          float st=stars(pos*98.)*.84+stars(pos*164.)*.42+stars(pos*54.);
          vec3 space=vec3(.013,.029,.061)+vec3(.63,.79,1.)*(st*(.47+galaxy)+galaxy*.068);
          float sx=mix(-.177,-.378,orbit)*mix(.51,1.,smoothstep(.55,1.3,aspect));
          vec2 sun=vec2(sx,-.045-.059*orbit-.5*sx*sx*tan(angle));
          float range=length(p-sun);
          if(limb<0.){
            vec3 n=vec3(0.,radius,0.)+ray*(-radius*ray.y-sqrt(max(0.,impact)));
            // Centre the South Atlantic beyond the Río de la Plata.
            n.yz=rot(angle+2.02-.12*orbit)*n.yz;
            vec2 uv=vec2(.5+atan(n.x,n.z)/6.283185-.155+orbit*.02,.5+asin(n.y)/3.141593);
            vec3 ground=texture2D(day,uv).rgb;
            float cloud=texture2D(clouds,uv).r;
            // Keep the detail sample away from the polar seams.
            float detail=texture2D(clouds,uv*vec2(3.61,2.4)+vec2(.2,-.186)).r;
            float cover=smoothstep(.13,.88,cloud*.78+detail*.54);
            float shadow=texture2D(clouds,uv+vec2(.0026,-.0005)).r;
            vec3 water=mix(ground*vec3(.59,.71,.73),vec3(.045,.22,.43),.3);
            space=mix(water*(1.-shadow*.54),vec3(.87,.84,.83),cover);
            space+=vec3(.73,.41,.18)*exp(-abs(p.x-sun.x)*14.+limb*6.)*(1.-cover);
            space=mix(space,vec3(.32,.59,.93),.51*exp(7.*limb));
          }
          space+=vec3(.054,.31,.76)*exp(-abs(limb)*68.);
          space+=vec3(.39,.63,.85)*exp(-abs(limb)*280.);
          sky=mix(sky,space,climb);
          float rays=pow(abs(cos(7.*atan(p.y-sun.y,p.x-sun.x))),12.);
          sky+=vec3(1.,.66,.28)*climb*(.029/(range+.009)+rays*exp(-range*23.)*.6);
          sky+=vec3(1.,.49,.13)*exp(-abs(p.y-sun.y)*240.-8.*range)*climb;
        }
        sky+=vec3(.46,.27,.078)*exp(-length(p-vec2(-.54,.21))*3.)*(1.-climb)*noon;
        gl_FragColor=vec4(pow(max(sky,0.),vec3(2.2)),1.);
      }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 3;
  scene.add(sky);
  return sky;
}
