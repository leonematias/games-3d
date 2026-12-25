import {group,box,oval,cyl,rod,tube,quad,bake,white,pi} from './mesh.js';

export function sailboat(scene){
  const g=group(scene),navy=0x103974,blue=0x188eca,wood=0xb16d32,gold=0xffbb35;
  // Each station gives the deck and keel of the curved hull, stern to bow.
  const hull=[[-.222,.057,.04],[-.164,.087,.071],[-.06,.099,.078],[.076,.085,.057],[.177,.048,.023],[.245,.001,0]];
  const rail=(i,s,f)=>{
    const [x,beam,base]=hull[i];
    return [x*(1-.19*f),-.085-.106*f+.023*(x/.25)**2,s*(beam+(base-beam)*f)];
  };
  for(let i=0;i<hull.length-1;i++){
    quad(g,wood,[rail(i,-1,0),rail(i+1,-1,0),rail(i+1,1,0),rail(i,1,0)]);
    for(const s of [-1,1]){
      for(const [top,bottom,color] of [[0,.16,white],[.16,.76,navy],[.76,.85,gold],[.85,1,navy]]){
        const side=[rail(i,s,top),rail(i+1,s,top),rail(i+1,s,bottom),rail(i,s,bottom)];
        quad(g,color,s>0?side:side.reverse());
      }
    }
  }
  quad(g,navy,[rail(0,-1,0),rail(0,1,0),rail(0,1,1),rail(0,-1,1)]);
  for(const s of [-1,1]){
    tube(g,gold,hull.map((_,i)=>rail(i,s,0)),.004);
    for(const i of [1,2,3]){
      const [x,y,z]=rail(i,s,.44);
      oval(g,gold,x,y,z,.014,.014,.008);
      oval(g,0x0a1e30,x,y,z+s*.005,.01,.01,.006);
    }
  }
  rod(g,wood,[.014,-.09,0],[.014,.239,0],.007,.004);
  rod(g,wood,[-.208,-.041,0],[.017,-.041,0],.005);
  oval(g,gold,.014,.24,0,.009,.009,.009);
  // A little belly in each sail catches the patio light as the boat turns.
  for(const s of [-1,1]){
    const edge=(row,col)=>{
      const t=row/10,u=col/6;
      return [.014+s*(.011+u*(.021+.179*t)),(s<0?.21:.165)*(1-t)-.033*t,.034*Math.sin(pi*u)*t];
    };
    for(let r=0;r<10;r++)for(let c=0;c<6;c++){
      const pts=[edge(r,c),edge(r,c+1),edge(r+1,c+1),edge(r+1,c)];
      const color=r===7||r===8||r===4?blue:0xfff8df;
      quad(g,color,pts);quad(g,color,pts.reverse());
    }
  }
  const flag=[[-.078,.216,.01],[.01,.236,0],[.01,.196,0],[-.078,.214,.01]];
  quad(g,0xe3222a,flag);quad(g,0xe3222a,flag.reverse());
  return bake(g);
}

export function raceCar(scene){
  const g=group(scene),red=0xe4161d,glass=0x12344d,tire=0x181818,alloy=0xcaced3;
  // The car faces +X. Twin white stripes follow the bonnet and roof.
  box(g,tire,0,-.054,0,.42,.025,.186);
  oval(g,red,0,-.017,0,.259,.064,.12);
  oval(g,glass,-.031,.022,0,.145,.093,.094);
  oval(g,red,-.047,.105,0,.079,.016,.077);
  for(const s of [-1,1]){
    oval(g,red,0,-.011,s*.078,.241,.065,.049);
    oval(g,white,.178,.031,s*.02,.08,.01,.012).rotation.z=-.235;
    oval(g,white,-.047,.12,s*.02,.065,.003,.011);
    rod(g,red,[-.158,.018,s*.065],[-.092,.103,s*.06],.008);
    rod(g,red,[.084,.027,s*.069],[.001,.105,s*.061],.006);
    oval(g,0xffedb2,.235,.004,s*.073,.017,.017,.029);
    box(g,0x841114,-.229,.047,s*.064,.016,.1,.012);
    for(const x of [-.156,.156]){
      const hub=(color,r,z,width)=>{
        cyl(g,color,x,-.046,s*(z+width/2),r,width).rotation.x=pi/2;
      };
      hub(tire,.067,.077,.061);
      hub(alloy,.044,.138,.003);
      hub(0x343942,.035,.141,.002);
      for(let j=0;j<5;j++){
        const a=j*2*pi/5;
        rod(g,alloy,[x,-.046,s*.144],[x+.036*Math.cos(a),-.046+.036*Math.sin(a),s*.144],.004);
      }
      hub(0xffbf3e,.012,.144,.004);
    }
    // White roundel with a raised racing number on both doors.
    cyl(g,white,0,-.008,s*.127,.044,.01).rotation.x=pi/2;
    tube(g,tire,[[-.015,.013],[-.002,.019],[.014,.011],[.001,-.006],[.015,-.021],[-.001,-.035],[-.017,-.029]]
      .map(([x,y])=>[s*x,y,s*.134]),.005,24);
  }
  box(g,red,-.225,.095,0,.062,.013,.272);
  oval(g,tire,.251,-.032,0,.012,.015,.066);
  return bake(g);
}
