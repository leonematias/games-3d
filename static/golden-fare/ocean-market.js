import * as T from 'three';

// The lower-right 768 × 512 tile is the original market elevation. Trace its
// joinery in tile pixels; depth is in metres, positive toward Ocean Drive.
export function addOceanMarket(scene, atlas) {
  const shop = new T.Group();
  shop.name = 'Ocean Market';
  shop.position.set(-131, .232, -47.3);
  shop.rotation.y = -Math.PI / 2;
  scene.add(shop);
  const x = px => (px / 768 - .5) * 20.6;
  const y = py => (1 - py / 512) * 8.2;
  const masonry = new T.MeshLambertMaterial({map: atlas, color: 0xede2d3});
  // The atlas already contains the light inside the shop. Keep that light
  // visible in the windows even where the projecting awning shades the frame.
  const glazing = new T.MeshPhongMaterial({
    map: atlas, color: 0xf5e8d1, emissiveMap: atlas, emissive: 0xffdeab,
    emissiveIntensity: .85, specular: 0x43382a, shininess: 42
  });
  const cloth = new T.MeshLambertMaterial({map: atlas, color: 0xffecce, side: T.DoubleSide});
  const surfaces = new Map();
  // Each corner carries elevation coordinates, depth, and an optional atlas sample.
  function quad(material, corners) {
    if (!surfaces.has(material)) surfaces.set(material, {positions: [], uvs: [], indices: []});
    const {positions, uvs, indices} = surfaces.get(material);
    const start = positions.length / 3;
    for (const [px, py, depth, u = px, v = py] of corners) {
      positions.push(x(px), y(py), depth);
      uvs.push((768 + Math.max(.5, Math.min(767.5, u))) / 1536,
               (512 - Math.max(.5, Math.min(511.5, v))) / 1024);
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  const back = -.62;
  function face(left, top, right, bottom, depth, material = masonry, sample = [left, top, right, bottom]) {
    const [u, v, s, t] = sample;
    quad(material, [[left,top,depth,u,v], [left,bottom,depth,u,t],
                    [right,bottom,depth,s,t], [right,top,depth,s,v]]);
  }
  // Expose the wood or brick returns wherever adjoining panels step back.
  function panel(l, t, r, b, d, behind = back, sample = [l,t,r,b]) {
    face(l,t,r,b,d,masonry,sample);
    const [u,v,s,e] = sample;
    quad(masonry, [[l,t,behind,u+4,v], [l,b,behind,u+4,e], [l,b,d,u,e], [l,t,d,u,v]]);
    quad(masonry, [[r,t,d,s,v], [r,b,d,s,e], [r,b,behind,s-4,e], [r,t,behind,s-4,v]]);
    quad(masonry, [[l,t,behind,u,v+3], [l,t,d,u,v], [r,t,d,s,v], [r,t,behind,s,v+3]]);
    quad(masonry, [[l,b,d,u,e], [l,b,behind,u,e-3], [r,b,behind,s,e-3], [r,b,d,s,e]]);
  }

  // Painted advertisement, stepped brick cornice and brick end walls.
  panel(0, 0, 768, 13, .16, -1.28);
  panel(0, 13, 768, 54, .035, -1.28);
  panel(0, 54, 768, 163, -.08, -1.28);
  panel(0, 163, 768, 174, .065, -1.28);
  panel(0, 174, 35, 512, -.13, -1.28, [1,268,34,511]);
  panel(733, 174, 768, 512, -.13, -1.28, [735,268,766,511]);
  for (const [l,r] of [[35,161],[161,300],[300,468],[468,605],[605,733]]) {
    face(l,174,r,265,back,masonry,[306,265,460,293]);
  }

  // The door is set behind the two display bays. Its threshold meets the walk.
  face(299,265,468,512,-.59);
  panel(299,504,468,512,-.16,-.59);
  for (const [l,r] of [[35,299],[468,733]]) {
    const a = l + 14, b = r - 14, bar = l === 35 ? 161 : 605;
    const interiorDepth = -.82;
    panel(l,265,a,512,-.15,interiorDepth);
    panel(b,265,r,512,-.15,interiorDepth);
    panel(a,425,b,512,-.23);
    panel(l-1,424,r+1,437,-.075);
    // Keep the original shelves on the back wall. The hanging fixtures and
    // sill baskets occupy the space in front, replacing their painted forms.
    face(a,265,bar,323,interiorDepth,glazing,[65,266,154,321]);
    face(bar,265,b,323,interiorDepth,glazing,[611,266,712,321]);
    face(a,323,b,372,interiorDepth,glazing,[a,323,b,359]);
    face(a,372,b,424,interiorDepth,glazing,[66,331,154,359]);
    panel(a,265,b,270,-.24,interiorDepth,[a,323,b,329]);
    panel(a,358,b,363,-.245,interiorDepth,[a,422,b,428]);
    panel(a,323,b,329,-.20,interiorDepth);
    panel(bar-2.4,270,bar+2.4,323,-.21,interiorDepth);
    panel(bar-2.4,329,bar+2.4,424,-.22,interiorDepth);
  }

  // The canvas changes pitch at the nose. Its scallops follow the bottom
  // edge of each woven stripe, with an open underside above the pavement.
  const stripeCount = 24;
  function section(f) {
    const t = f / (stripeCount * 6);
    return {wall: 32+704*t, lip: 11+746*t, hem: 257+5*Math.sin(Math.PI*(f%6)/6)};
  }
  for (let i = 0; i < stripeCount * 6; i++) {
    const a = section(i), b = section(i+1);
    quad(cloth, [[a.wall,174,.015], [a.lip,232,1.74,a.lip,236],
                 [b.lip,232,1.74,b.lip,236], [b.wall,174,.015]]);
    quad(cloth, [[a.lip,232,1.74,a.lip,236], [a.lip,240,1.81,a.lip,241],
                 [b.lip,240,1.81,b.lip,241], [b.lip,232,1.74,b.lip,236]]);
    quad(cloth, [[a.lip,240,1.81,a.lip,241], [a.lip,a.hem,1.80,a.lip,254],
                 [b.lip,b.hem,1.80,b.lip,254], [b.lip,240,1.81,b.lip,241]]);
  }

  const fittings = [], fruit = [], pose = new T.Object3D();
  function item(batch, px, py, pz, w, h, d, color, tilt = 0) {
    pose.position.set(px,py,pz);
    pose.scale.set(w,h,d);
    pose.rotation.set(tilt,0,0);
    pose.updateMatrix();
    batch.push([pose.matrix.clone(),color]);
  }
  const iron = '#474b41';
  // Tie each folding arm to a wall plate and the continuous front rail.
  const railDepth = 1.74;
  item(fittings,0,y(240),railDepth,x(754)-x(14),.11,.08,iron);
  for (const [px,post] of [[32,-.13],[161,-.21],[295,-.15],[470,-.15],[605,-.21],[736,-.13]]) {
    const low = y(279), rise = y(240)-low, run = railDepth-post;
    item(fittings,x(px),low+.04,post+.024,.115,.31,.05,iron);
    item(fittings,x(px),low+rise/2,post+run/2,.053,.055,Math.hypot(rise,run),iron,-Math.atan2(rise,run));
  }
  // Warm brass pulls on the recessed double doors.
  for (const px of [377,390]) {
    for (const py of [389,414]) item(fittings,x(px),y(py),-.50,.06,.06,.18,'#8f6c3e');
    item(fittings,x(px),y(401.5),-.405,.052,y(388)-y(415),.055,'#be9559');
  }

  // Trace the weave and lip of a basket from the original citrus display.
  // A slightly flared body, rolled rim and a mound of fruit sit on the sill.
  const floor = y(424), centreDepth = -.34;
  function basket(px, width) {
    const sides = 20;
    const rings = [[0,.78,419],[.11,.87,414],[.38,1,401],[.395,1.025,399],[.435,1.01,396],[.443,.94,400]];
    function point(n, [height, scale, v], u) {
      const angle = n*2*Math.PI/sides;
      return [px+Math.cos(angle)*scale*width*.5*768/20.6, 424-height*512/8.2,
              centreDepth+Math.sin(angle)*scale*.25,u,v];
    }
    for (let i=0; i<sides; i++) {
      const u = 59+(i%5)*8;
      for (let j=1; j<rings.length; j++) {
        const low = rings[j-1], high = rings[j];
        quad(masonry,[point(i,low,u),point(i,high,u),point(i+1,high,u+8),point(i+1,low,u+8)]);
      }
    }
  }
  function crate(px,width) {
    const cx = x(px), depth = .46;
    item(fittings,cx,floor+.045,centreDepth,width,.09,depth,'#815c3a');
    for (const side of [-1,1]) {
      item(fittings,cx+side*(width/2-.033),floor+.18,centreDepth,.066,.36,depth,'#916641');
      for (const level of [.115,.245]) {
        item(fittings,cx,floor+level,centreDepth+side*.21,width,.095,.046,'#a97c50');
      }
      item(fittings,cx+side*(width/2-.095),floor+.17,centreDepth+.23,.075,.31,.025,'#77553a');
    }
    item(fittings,cx+.32,floor+.299,centreDepth+.237,.18,.115,.014,'#e1d2a5',-.11);
  }
  const colors = [['#ce7223','#ea9637','#df8425'],['#96a543','#bdba50','#a2ac44'],
                  ['#af4731','#be5237','#993d2c']];
  const stock = [[89,1.42,0,true],[153,1.18,1,true],[223,1.55,2,false],
                 [530,1.46,1,true],[598,1.58,2,false],[672,1.28,0,true]];
  for (const [i,[px,width,variety,woven]] of stock.entries()) {
    if (woven) basket(px,width);
    else crate(px,width);
    const rim = woven ? .435 : .30;
    for (let row=0; row<3; row++) {
      const raised = row===2;
      const count = Math.floor(width/.155)-(raised?3:1);
      for (let n=0; n<count; n++) {
        const k=i*13+row*17+n*7, size=.153+.021*Math.sin(k);
        const across=(n-(count-1)/2)*.16;
        const mound=Math.max(0,1-(across/(width*.5))**2);
        item(fruit,x(px)+across+.022*Math.sin(k*3),
          floor+rim-.015+(raised?.12:.018)*mound+.024*Math.cos(k),
          centreDepth+(raised?0:(row-.5)*.19)+.021*Math.sin(k),
          size,size*(variety===1?1.14:.95),size,colors[variety][(k+n)%3]);
      }
    }
  }

  function addMesh(mesh, name) {
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    shop.add(mesh);
  }
  // Spin each profile around its stem. Close pairs of rings give the enamel
  // shades a rolled edge and the preserve jars a printed band and metal lid.
  function turnedProfile(rings, segments) {
    const geometry = new T.LatheGeometry(rings.map(([r,h]) => new T.Vector2(r,h)), segments);
    const colors = [];
    for (let side=0; side<=segments; side++) {
      for (const [, , color] of rings) new T.Color(color).toArray(colors, colors.length);
    }
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors,3));
    return geometry;
  }
  const lampGeometry = turnedProfile([
    [0,-.09,'#fff0b6'], [.065,-.073,'#ffe39b'], [.09,-.035,'#ffe3a1'],
    [.095,.018,'#ffe6ac'], [.365,-.018,'#ffdd99'], [.40,-.025,'#bd9354'],
    [.405,.003,'#ae8e56'], [.39,.025,'#455e53'], [.28,.126,'#416155'],
    [.14,.175,'#698274'], [.082,.204,'#465c50'], [.068,.265,'#a48750'], [0,.265,'#705d3f']
  ], 24);
  const lampMaterial = new T.MeshBasicMaterial({vertexColors:true});
  for (const px of [199,636]) {
    const bottom = y(303), ceiling = y(265);
    const lamp = new T.Mesh(lampGeometry,lampMaterial);
    lamp.position.set(x(px),bottom,-.37);
    addMesh(lamp,'Enamel pendant');
    item(fittings,x(px),(bottom+.265+ceiling)/2,-.37,.028,ceiling-bottom-.265,.028,iron);
  }
  const jars = [];
  // Loose groups of preserves leave gaps through to the painted stockroom.
  for (const [start,count,h,tint] of [[64,4,.30,'#d5a363'],[119,3,.39,'#abba73'],
      [213,5,.31,'#cb836b'],[498,3,.40,'#b2c589'],[549,4,.295,'#d7a467'],
      [624,3,.33,'#ce8970'],[671,4,.36,'#dcb777']]) {
    for (let i=0; i<count; i++) {
      const size = h*(1+.035*Math.sin(start+i));
      item(jars,x(start)+i*.207,y(358),-.465+(i%2)*.037,.162,size,.162,tint);
    }
  }
  const jarGeometry = turnedProfile([
    [.43,0,'#603f2d'], [.5,.07,'#805230'], [.5,.23,'#b27c49'],
    [.502,.24,'#f2deb5'], [.502,.50,'#fff1cd'], [.5,.51,'#b27c49'],
    [.5,.73,'#cdab7e'], [.38,.83,'#8d7953'], [.38,.87,'#736a51'],
    [.42,.88,'#e2c38c'], [.42,.98,'#d4b078'], [.35,1,'#f5d19b'], [0,1,'#dfbd89']
  ],12);
  for (const [material, {positions, uvs, indices}] of surfaces) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions,3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uvs,2));
    g.setIndex(indices);
    g.computeVertexNormals();
    addMesh(new T.Mesh(g,material),material === cloth ? 'Striped canvas' : material === glazing ? 'Shop windows' : 'Market joinery and masonry');
  }
  const finish = new T.MeshLambertMaterial();
  const jarFinish = new T.MeshPhongMaterial({vertexColors:true, specular:0x68513d, shininess:32});
  for (const [batch, geometry, material, name] of [
    [fittings,new T.BoxGeometry(),finish,'Shop fittings'],
    [fruit,new T.SphereGeometry(.5,8,5),finish,'Window produce'],
    [jars,jarGeometry,jarFinish,'Market preserves']
  ]) {
    const mesh = new T.InstancedMesh(geometry, material, batch.length);
    batch.forEach(([matrix,color],i) => {
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,new T.Color(color));
    });
    addMesh(mesh,name);
  }
}
