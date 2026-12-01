import * as T from 'three';
import {mergeGeometries} from '../destructable-meshes/vendor/BufferGeometryUtils.js';
import {canvasTexture} from './city.js';
import {downtownTexture} from './downtown-batches.js';

// All dimensions are metres in the entrance's frame. Positive v faces the curb.
export function destinationFronts(b) {
  const enamel = new T.MeshLambertMaterial({map:downtownTexture('destination-enamel.webp'), vertexColors:true});
  const dial = [0,0,480,480], letters = [768,0,256,1024], poster = [484,4,280,500];
  const fan = [0,512,640,288], listings = [0,832,640,144], stone = [2,1272,508,252];
  const nameplate = [0,1032,1024,96], endplate = [0,1140,448,112], boxOffice = [462,1140,554,112];
  const solid = [736,1400,1,1];
  const clockSide = new T.CylinderGeometry(.5,.5,1,32,1,true).rotateZ(Math.PI/2);
  const clockFace = new T.CircleGeometry(.5,32);
  // A marquee with canted ends gives each bank of changeable letters a real return.
  const outline=new T.Shape();
  outline.moveTo(-10.8,0);outline.lineTo(10.8,0);outline.lineTo(10.8,-2.55);
  outline.lineTo(8.6,-4.75);outline.lineTo(-8.6,-4.75);outline.lineTo(-10.8,-2.55);outline.closePath();
  const marquee=new T.ExtrudeGeometry(outline,{depth:1,bevelEnabled:false}).rotateX(-Math.PI/2);
  marquee.translate(0,-.5,0);

  return function build(kind,x,z,yaw,width) {
    // Bake one mesh per address. The renderer can cull either facade as a unit.
    const pieces = [];
    const transform = new T.Object3D();
    function add(shape, color, region) {
      const g = shape.index ? shape.toNonIndexed() : shape.clone();
      const uv = g.attributes.uv;
      const [left,top,w,h] = region;
      const rgb = new T.Color(color), colors = new Float32Array(uv.count*3);
      for (let i=0; i<uv.count; i++) {
        uv.setXY(i,(left+.5+uv.getX(i)*(w-1))/1024,1-(top+.5+(1-uv.getY(i))*(h-1))/1536);
        rgb.toArray(colors,i*3);
      }
      g.setAttribute('color',new T.BufferAttribute(colors,3));
      transform.updateMatrix();
      pieces.push(g.applyMatrix4(transform.matrix));
    }
    function part(u,y,v,w,h,d,color,angle=0,shape=b.cube,region=solid) {
      transform.position.set(u,y,v);
      transform.rotation.set(0,angle,0);
      transform.scale.set(w,h,d);
      add(shape,color,region);
    }
    function strut(u,y1,v1,y2,v2,width,depth,color) {
      transform.position.set(u,(y1+y2)/2,(v1+v2)/2);
      transform.rotation.set(Math.atan2(v2-v1,y2-y1),0,0);
      transform.scale.set(width,Math.hypot(y2-y1,v2-v1),depth);
      add(b.cube,color,solid);
    }
    function finish() {
      const g = mergeGeometries(pieces);
      b.part(x,0,z,1,1,1,'white',yaw,{g,m:enamel});
    }
    const brass='#c19b5f', dark='#264747', copper='#689083', cream='#dfcfad';
    if (kind==='square') {
      // An open bronze lantern on a low granite plinth. Four enamel faces sit above
      // a single brass pendulum, visible through the frame from either lane.
      const octagon=new T.CylinderGeometry(.5,.5,1,8);
      const taper=new T.CylinderGeometry(.13,.5,1,8);
      part(0,.36,0,1.36,.26,1.36,'#857c6e');
      part(0,.69,0,1.18,.40,1.18,cream,0,b.cube,stone);
      part(0,.96,0,1.23,.14,1.23,brass);
      for(const side of [-1,1])for(const end of [-1,1]){
        part(side*.46,2.12,end*.46,.14,2.2,.14,dark);
        part(side*.46,1.33,end*.46,.22,.56,.22,copper);
      }
      part(0,2.59,0,.065,1.28,.065,brass);
      part(0,1.93,0,.51,.55,.51,brass,0,octagon);
      part(0,3.21,0,1.32,.23,1.32,dark);
      part(0,3.48,0,1.64,.34,1.64,copper);
      part(0,4.51,0,1.99,1.88,1.99,dark);
      const faceY=4.52;
      for(let side=0;side<4;side++){
        const angle=side*Math.PI/2,sin=Math.sin(angle),cos=Math.cos(angle);
        function face(u,height,out,w,h,d,color,roll=0,shape=b.cube){
          transform.position.set(u*cos+out*sin,faceY+height,-u*sin+out*cos);
          transform.rotation.set(0,angle,roll,'YXZ');
          transform.scale.set(w,h,d);
          add(shape,color,solid);
        }
        face(0,0,1.005,1.88,1.88,1,brass,0,clockFace);
        face(0,0,1.018,1.72,1.72,1,'#fff1cc',0,clockFace);
        for(let mark=0;mark<12;mark++){
          const a=mark*Math.PI/6,major=mark%3===0;
          face(.70*Math.sin(a),.70*Math.cos(a),1.034,major?.085:.046,major?.23:.12,.02,dark,-a);
        }
        // Ten past five, with two different hand lengths against the ivory enamel.
        face(.258,.149,1.055,.075,.60,.027,dark,-Math.PI/3);
        face(.097,-.182,1.078,.11,.42,.026,dark,-2.65);
        face(0,0,1.099,.13,.13,1,brass,0,clockFace);
      }
      part(0,5.53,0,2.18,.16,2.18,brass);
      part(0,5.86,0,2.39,.52,2.39,copper,Math.PI/8,taper);
      part(0,6.21,0,.38,.22,.38,dark,0,octagon);
      part(0,6.47,0,.32,.40,.32,brass,0,taper);
      finish();
      return;
    }
    if (kind==='station') {
      // A dressed headhouse, with a fanlight above the shelter and stepped corner pylons.
      part(0,8.25,.70,18.4,6.4,1.45,cream,0,b.cube,stone);
      part(0,8.75,1.44,12,5.4,1,'white',0,b.flat,fan);
      part(0,11.66,.64,18.95,.42,1.9,cream);
      for (const side of [-1,1]) {
        const u=side*9.1;
        part(u,7.15,.46,2.7,13.7,1.72,'#c8b699',0,b.cube,stone);
        part(u,13.85,.36,2.25,.66,1.6,cream);
        part(u,14.35,.24,1.76,.48,1.39,copper);
        for (const du of [-.68,0,.68]) part(u+du,10.1,1.37,.17,5.5,.21,'#ac9575');
      }
      // Cantilevered iron-and-glass shelter. Underside ribs rest on diagonal wall brackets.
      part(0,5.40,2.2,24,.24,4.65,copper);
      part(0,5.52,4.53,24.15,1.47,.23,dark);
      for (const u of [-11.8,-7.8,-3.9,0,3.9,7.8,11.8]) {
        part(u,5.23,2.15,.15,.30,4.66,dark);
        strut(u,3.55,1.08,5.12,3.7,.14,.17,dark);
      }
      // Opal pendants are suspended between the canopy trusses above the
      // taxi queue. Their fluted housings and lit glass face the road below.
      const globe=new T.LatheGeometry([[0,-.36],[.13,-.34],[.25,-.27],[.32,-.14],[.34,.01],[.327,.067],[.317,.084],[0,.084]].map(([r,h])=>new T.Vector2(r,h)),16);
      const shade=new T.LatheGeometry([[0,.17],[.11,.17],[.22,.065],[.30,-.025],[.334,-.085],[.331,-.095],[.286,-.095]].map(([r,h])=>new T.Vector2(r,h)),16);
      // The 49 cm opal narrows into the rolled lower lip of the spun shade.
      globe.scale(.72,.72,.72);shade.scale(.78,.78,.78);
      const amber=new T.Color('#c4a383'),milk=new T.Color('#f2e4c9'),c=new T.Color(),glassColors=[];
      const points=globe.getAttribute('position');
      for(let i=0;i<points.count;i++){
        c.copy(milk).lerp(amber,T.MathUtils.smoothstep(points.getY(i),-.075,.13));
        glassColors.push(c.r,c.g,c.b);
      }
      globe.setAttribute('color',new T.Float32BufferAttribute(glassColors,3));
      const opal=new T.MeshStandardMaterial({vertexColors:true,emissive:'#d7a46b',emissiveIntensity:.23,roughness:.38});
      // Bake six overlapping pools under the roof. This leaves the street and
      // surrounding offices on their existing sunlight and shadow programs.
      const canvas=document.createElement('canvas');canvas.width=canvas.height=80;
      const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(40,40,0,40,40,39);
      gradient.addColorStop(0,'rgba(255,203,136,.34)');gradient.addColorStop(.48,'rgba(246,189,116,.19)');
      gradient.addColorStop(1,'rgba(242,185,117,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,80,80);
      const poolMap=new T.CanvasTexture(canvas);poolMap.colorSpace=T.SRGBColorSpace;
      const pool=new T.MeshBasicMaterial({map:poolMap,transparent:true,opacity:.46,blending:T.AdditiveBlending,depthWrite:false});
      const paving=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
      const bulbs=[];
      for(const u of [-9.65,-5.85,-1.95,1.95,5.85,9.65]){
        const v=2.93;
        b.part(x+u*Math.cos(yaw)+v*Math.sin(yaw),.244,z-u*Math.sin(yaw)+v*Math.cos(yaw),4.16,1,2.86,'white',yaw,{g:paving,m:pool,nearby:true,shadow:false});
        part(u,5.205,v,.29,.215,.29,brass,0,b.cylinder);
        part(u,4.76,v,.066,.78,.066,brass,0,b.cylinder);
        part(u,4.39,v,.22,.22,.22,dark,0,b.cylinder);
        part(u,4.36,v,1,1,1,dark,0,shade);
        part(u,3.97,v,.09,.06,.09,brass,0,b.cylinder);
        bulbs.push(globe.clone().translate(u,4.235,v));
      }
      b.part(x,0,z,1,1,1,'white',yaw,{g:mergeGeometries(bulbs),m:opal});
      for(const bulb of bulbs)bulb.dispose();
      // The narrow departure blade is hung perpendicular to the fascia, so
      // it points along the platform and can be read from either approach.
      const bladeU=-4.45,bladeV=3.10,boardY=3.36;
      for(const v of [bladeV-.78,bladeV+.78])part(bladeU,4.536,v,.05,1.574,.05,brass);
      part(bladeU,boardY,bladeV,.13,.81,2.61,dark);
      const boardMap=canvasTexture(640,192,ctx=>{
        ctx.fillStyle='#243f3c';ctx.fillRect(0,0,640,192);
        ctx.strokeStyle='#c8b485';ctx.lineWidth=5;ctx.strokeRect(9,9,622,174);
        ctx.fillStyle='#e8dabb';ctx.fillRect(27,34,134,124);
        ctx.font='bold 61px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillStyle='#233d39';ctx.fillText('1–4',94,99,117);
        ctx.textAlign='left';ctx.fillStyle='#fff0d2';ctx.font='bold 67px sans-serif';
        ctx.fillText('PLATFORMS',184,100,422);
      });
      const board=new T.MeshLambertMaterial({map:boardMap,emissiveMap:boardMap,emissive:'#f6e7ce',emissiveIntensity:.15});
      for(const sign of [-1,1]){
        const du=bladeU+sign*.069;
        b.part(x+du*Math.cos(yaw)+bladeV*Math.sin(yaw),boardY,z-du*Math.sin(yaw)+bladeV*Math.cos(yaw),2.51,.73,1,'white',yaw+sign*Math.PI/2,{m:board,g:b.flat});
      }
      part(0,5.52,4.66,19.7,1.43,1,'white',0,b.flat,nameplate);
      for (const side of [-1,1]) {
        part(side*11.96,5.52,2.35,.18,1.47,4.46,dark);
        part(side*12.06,5.52,2.35,4.35,1.43,1,'white',side*Math.PI/2,b.flat,endplate);
      }
      // A cast drum clock hangs clear of the cornice. Both dial bezels face moving traffic.
      const u=-9.1, v=4.45, y=11.65, cant=.22;
      part(u,14.35,2.69,.29,.27,4.18,dark);
      strut(u,11.73,1.17,14.24,4.49,.17,.17,dark);
      part(u,13.98,v,.28,.66,.27,brass);
      part(u,y,v,.82,4.18,4.18,brass,cant,clockSide);
      for (const side of [-1,1]) {
        const du=side*Math.cos(cant),dv=-side*Math.sin(cant);
        part(u+.411*du,y,v+.411*dv,4.18,4.18,1,'white',cant+side*Math.PI/2,clockFace,dial);
      }
      finish();
      return;
    }

    const velvet='#702b3f',wine='#4c2433',champagne='#e4bf83',ivory='#ffdeb0';
    // The Deco corner rises in three setbacks. Its ribbed stonework turns the street corner.
    const corner=width/2-3.3;
    // Course the corner pier at masonry scale. Deep joints survive the oblique view around Union.
    part(corner,8.35,-1.65,6.82,16.15,4.82,'#957b66');
    const course=.88,baseY=.275;
    for(let row=0;row<18;row++){
      const y=baseY+(row+.5)*course;
      const middle=corner+(row%2?.72:-.72),left=corner-3.45,right=corner+3.45;
      for(const [start,end] of [[left,middle],[middle,right]]){
        part((start+end)/2,y,-1.65,end-start-.026,course-.034,4.9,
          row%4===1?'#c4a38d':'#d0b49a',0,b.cube,stone);
      }
    }
    part(corner,16.28,-1.65,6.94,.34,4.94,'#c7a98c',0,b.cube,stone);
    part(corner,16.94,-1.66,5.75,1.12,4.25,'#dac6aa');
    part(corner,18.01,-1.67,4.45,1.1,3.55,'#bd9477');
    for (const du of [-1.35,0,1.35]) {
      const h=du===0?14.2:12.85;
      part(corner+du,3.65+h/2,.90,.53,h,.52,cream);
      part(corner+du,3.65+h/2,1.2,.16,h,.14,brass);
    }
    // Bronze poster vitrines animate the solid corner at walking height.
    part(corner,2.39,1.0,2.75,4.27,.40,wine);
    part(corner,2.39,1.23,2.47,3.97,1,'white',0,b.flat,poster);
    part(corner+3.52,2.39,-1.63,.32,4.27,2.75,wine);
    part(corner+3.70,2.39,-1.63,2.47,3.97,1,'white',Math.PI/2,b.flat,poster);
    for (const y of [6.05,6.42,6.79]) {
      part(11.5,y,.82,width/2-10,.19,1.5,champagne);
      part(width/2+.12,y,-2.75,.57,.19,8.5,champagne);
    }
    // Stepped backplate around the box office, visible beyond the projecting marquee.
    part(0,7.3,.83,15.4,5.35,1.8,wine);
    part(0,10.35,.62,12.35,.84,1.62,velvet);
    part(0,10.99,.52,9.6,.48,1.36,brass);
    part(0,8.90,1.75,13.75,1.5,1,'white',0,b.flat,boxOffice);
    for (const [y,h,scale,col] of [[4.64,.26,1.035,brass],[4.88,.25,1.025,wine],[5.54,1.10,1,'#edcd99'],[6.18,.22,1.035,wine],[6.39,.19,1.06,champagne]]) {
      part(0,y,.22,scale,h,scale,col,0,marquee);
    }
    part(0,5.52,4.985,15.8,.97,1,'white',0,b.flat,listings);
    for (const side of [-1,1]) {
      part(side*9.71,5.55,3.89,2.96,.98,1,'white',side*Math.PI/4,b.flat,listings);
      for(let i=0;i<10;i++) part(side*(.56+i*1.05),4.49,4.63,.105,.10,.105,ivory,0);
    }
    // The side entrance sits under the east end of the marquee, beside the
    // ticket booth. A two-sided enamel flag hangs below the soffit at cab height.
    const door=-3;
    part(door,1.78,1.14,2.32,3.06,.39,brass);
    part(door,1.74,1.35,2.08,2.87,.08,wine);
    for(const side of [-1,1]){
      const leaf=door+side*.50;
      part(leaf,1.75,1.41,.965,2.78,.065,velvet);
      part(leaf,2.40,1.456,.54,.76,.038,brass);
      part(leaf,2.40,1.482,.44,.66,.026,'#354347');
      part(leaf-side*.31,1.50,1.49,.12,.46,.056,champagne);
      part(leaf,.51,1.456,.89,.20,.034,brass);
    }
    const flagY=3.77,flagOut=2.57;
    part(door,4.03,1.07,.26,.48,.34,brass);
    strut(door,3.81,1.19,4.12,1.90,.085,.095,brass);
    part(door,4.16,flagOut,.10,.12,2.88,brass);
    part(door,flagY,flagOut,.16,.68,2.80,wine);
    const glass=downtownTexture('stage-door.png');
    const flag=new T.MeshLambertMaterial({map:glass,emissiveMap:glass,emissive:'#5c5142'});
    for(const side of [-1,1]){
      const across=door+side*.086;
      b.part(x+across*Math.cos(yaw)+flagOut*Math.sin(yaw),flagY,
        z-across*Math.sin(yaw)+flagOut*Math.cos(yaw),2.73,.625,1,'white',
        yaw+side*Math.PI/2,{g:b.flat,m:flag,shadow:false});
    }
    // Vertical channels read from either end of Union Street. The narrow outer edge
    // carries its own gold piping, and three fluted fins continue through the crown.
    const u=corner+.15,v=2.78,base=5.94,height=10.4,cant=-.68;
    function bladePiece(across,y,along,w,h,d,color,angle=0,shape,region) {
      part(u+across*Math.cos(cant)+along*Math.sin(cant),y,
        v-across*Math.sin(cant)+along*Math.cos(cant),w,h,d,color,cant+angle,shape,region);
    }
    bladePiece(0,base+height/2,0,.82,height,3.64,velvet);
    for (const side of [-1,1]) {
      bladePiece(side*.423,base+height/2,0,3.53,height-.12,1,'white',side*Math.PI/2,b.flat,letters);
      bladePiece(side*.32,base+height/2,1.84,.15,height+.08,.16,champagne);
    }
    for (const [offset,h] of [[-1.03,.80],[0,1.49],[1.03,.80]]) {
      bladePiece(0,base+height+h/2,offset,.64,h,.76,brass);
      bladePiece(0,base+height+h,offset,.70,.17,.79,champagne);
    }
    for (const y of [8.4,14.9]) {
      part(u+1.05,y,.9,.35,.28,1.96,wine);
      strut(u+1.05,y-.96,.28,y,1.72,.16,.16,brass);
    }
    finish();
  };
}
