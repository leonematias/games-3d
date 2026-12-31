// RGB is both the visible enamel and linear transmittance for the solar bake.
const {abs,cos,sin,atan2,floor,hypot,PI}=Math;
const lead=[1,1,3],blue=[7,45,246],aqua=[20,163,240],red=[246,9,33],
  gold=[255,139,22],cream=[255,219,128],violet=[127,31,216],leaf=[12,194,144];
const mod=(x,r)=>x-r*floor(x/r);
function flower(x,y,petals){
  const r=hypot(x,y),a=atan2(y,x);
  if(r>.96)return lead;
  if(r>.82)return r>.9?gold:blue;
  if(r<.18)return cream;
  const w=cos(petals*a);
  if(abs(r-.49-.25*w)<.064)return lead;
  return r<.49+.25*w?(w>.58?cream:red):aqua;
}
function rose(x,y){
  const r=hypot(x,y),a=atan2(y,x),da=mod(a+PI/16,PI/8)-PI/16;
  if(r>1)return null;
  if(r<.19)return flower(x/.19,y/.19,8);
  if(r<.22||r>.94)return abs(r-.204)<.006||abs(r-.974)<.012?cream:r>.96?red:lead;
  const along=cos(da)*r,cross=abs(sin(da)*r);
  if(r>.68){
    const d=hypot(along-.81,cross);
    if(d<.133)return flower((along-.81)/.133,cross/.133,5);
    if(d<.15)return lead;
    return d<.16?cream:blue;
  }
  const f=abs(da)*16/PI;
  if(f>.89||r>.667)return lead;
  if(f>.77)return gold;
  if(f>.6)return blue;
  if(r<.32)return cream;
  const edge=abs(r-.485)*6+f*1.15;
  if(abs(edge-.69)<.085)return lead;
  return edge<.55?gold:edge<.7?cream:r>.52?red:violet;
}
function lancet(x,y){
  if(y<0||y>1||abs(x)>1)return null;
  const e=Math.max(abs(x),y>.74?Math.sqrt((1+abs(x))**2+3*((y-.74)/.26)**2)-1:0);
  if(e>=1)return null;
  if(e>.94||y<.018)return lead;
  if(e>.83)return e>.89?gold:blue;
  if(e>.72)return mod(y*23,1)<.32?cream:red;
  const t=y*4.6;
  const dy=(mod(t,1)-.5)*2,dx=x/.72;
  const d=abs(dx)+abs(dy);
  if(abs(d-.95)<.065)return lead;
  if(d>1)return abs(d-1.2)<.09?gold:blue;
  if(d>.79)return red;
  if(hypot(dx,dy)<.58)return flower(dx/.58,dy/.58,4+floor(t)%3);
  if(abs(d-.72)<.035)return gold;
  return y>.5?leaf:violet;
}
function bay(x,y){
  const dx=x*3;
  if(y>.71){
    const r=hypot(dx,(y-.84)*5.5);
    if(r<.81)return flower(dx/.81,(y-.84)*5.5/.81,8);
  }
  return lancet((dx-Math.round(dx/1.47)*1.47)/.664,(y-.025)/.72);
}
function raster(w,h,paint){
  const data=new Uint8Array(w*h*3);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=(i+.5)/w*2-1,y=(j+.5)/h;
    const color=paint(x,y);
    if(!color)continue;
    // Fine lead lattice and slag-glass variation in each piece.
    const u=(x*.87+y)*12,v=(x*.87-y)*12;
    const seed=mod(13*floor(u)+17*floor(v)+7*floor(u)*floor(v),29);
    const line=Math.min(mod(u,1),mod(v,1),mod(u+v,1)*1.2,mod(u-v,1)*1.2);
    const value=line<.052?.032:line<.08?.37:.23+seed/36;
    for(let k=0;k<3;k++)data[3*(j*w+i)+k]=Math.max(1,Math.round(color[k]*value));
  }
  return data;
}
export function glass(){
  const panel=raster(512,512,bay),filter=new Uint8Array(2560*512*3);
  for(let y=0;y<512;y++)for(let i=0;i<5;i++)
    filter.set(panel.subarray(y*1536,(y+1)*1536),(5*y+i)*1536);
  return {filter,rose:raster(1024,1024,(x,y)=>rose(x,y*2-1)),lancet:raster(256,768,lancet)};
}
