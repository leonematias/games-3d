import * as T from 'three';

// Keep fine trim attached to this parcel's frustum bounds. Instanced glass
// retains its real floor spacing and its existing shared curtain-wall shader.
export function parcelTrim(batches,x,z){
  const positions=[],normals=[],colors=[];
  const point=new T.Vector3(),normal=new T.Vector3(),up=new T.Vector3(0,1,0),rotation=new T.Quaternion();
  const scale=new T.Vector3(),axes=new T.Matrix3(),matrix=new T.Matrix4(),tint=new T.Color();
  function add(g,px,py,pz,sx,sy,sz,color){
    matrix.compose(point.set(px-x,py,pz-z),rotation,scale.set(sx,sy,sz));axes.getNormalMatrix(matrix);
    const p=g.attributes.position,n=g.attributes.normal;tint.set(color);
    for(let i=0;i<(g.index?.count??p.count);i++){
      const at=g.index?g.index.getX(i):i;
      point.fromBufferAttribute(p,at).applyMatrix4(matrix);positions.push(point.x,point.y,point.z);
      normal.fromBufferAttribute(n,at).applyNormalMatrix(axes);normals.push(normal.x,normal.y,normal.z);
      colors.push(tint.r,tint.g,tint.b);
    }
  }
  return {...batches,
    part(px,py,pz,sx,sy,sz,c,yaw=0,options={}){
      if(options.m){batches.part(px,py,pz,sx,sy,sz,c,yaw,options);return;}
      rotation.setFromAxisAngle(up,yaw);add(options.g??batches.cube,px,py,pz,sx,sy,sz,c);
    },
    beam(x0,y0,z0,x1,y1,z1,w,d,c){
      const line=new T.Vector3(x1-x0,y1-y0,z1-z0),length=line.length();
      rotation.setFromUnitVectors(up,line.normalize());add(batches.cube,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,w,length,d,c);
    },
    flush(){
      const geometry=new T.BufferGeometry();
      for(const [key,data] of [['position',positions],['normal',normals],['color',colors]])geometry.setAttribute(key,new T.Float32BufferAttribute(data,3));
      const material=new T.MeshLambertMaterial({vertexColors:true});
      batches.part(x,0,z,1,1,1,'#ffffff',0,{g:geometry,m:material});
    }
  };
}
