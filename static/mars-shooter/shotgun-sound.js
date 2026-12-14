// Bake a few stereo takes once. The initial impact stays in the center,
// the outpost reflections spread out, then the two metallic beats follow
// the grip's animation at 355 and 550 ms.
export function shotgunBank(ctx){
  const sr=ctx.sampleRate,tau=2*Math.PI;
  return [1,.957,1.048].map((pitch,index)=>{
    let seed=737+index;
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648-1);
    const clip=ctx.createBuffer(2,Math.ceil(sr*1.22),sr);
    const core=new Float32Array(clip.length);
    let bass=0,body=0,air=0,phase=0;
    for(let i=0;i<core.length;i++){
      const t=i/sr,n=random();
      air+=(n-air)*(1-Math.exp(-tau*5100/sr));
      body+=(n-body)*(1-Math.exp(-tau*830/sr));
      bass+=(n-bass)*(1-Math.exp(-tau*155/sr));
      phase+=tau*(51+133*Math.exp(-t*48))*pitch/sr;
      const knock=Math.sin(phase)*.54*Math.exp(-t*14);
      const snap=(n-air)*1.05*Math.exp(-t*96)+air*.77*Math.exp(-t*36);
      const boom=(body-bass)*2.4*Math.exp(-t*20)+bass*2.9*Math.exp(-t*8);
      core[i]=Math.tanh((knock+snap+boom)*1.55)*Math.min(1,t*2300)*.84;
    }
    for(let channel=0;channel<2;channel++){
      const data=clip.getChannelData(channel);
      data.set(core);
      for(const [delay,gain] of [[.046,.25],[.079,-.17],[.143,.138],[.233,.09],[.332,-.045]]){
        const lag=Math.round(sr*(delay+random()*.011));
        let wall=0;
        for(let i=lag;i<data.length;i++){
          wall+=.26*(data[i-lag]-wall);
          data[i]+=wall*gain;
        }
      }
      function clank(start,hz,amount){
        const onset=Math.round(sr*start);
        for(let j=0;j<sr*.13;j++){
          const t=j/sr,a=t*tau*hz*pitch;
          const metal=.41*Math.sin(a)+.19*Math.sin(a*2.57)+.1*Math.sin(a*4.83);
          data[onset+j]+=amount*(metal*Math.exp(-t*55)+random()*Math.exp(-t*145))*Math.min(1,t*3000);
        }
      }
      let bright=0;
      for(let i=0;i<sr*.57;i++){
        const t=i/sr,n=random();
        bright+=.24*(n-bright);
        const pull=Math.max(0,Math.sin(Math.PI*Math.min(1,Math.max(0,(t-.216)/.139))));
        const push=Math.max(0,Math.sin(Math.PI*Math.min(1,Math.max(0,(t-.425)/.125))));
        data[i]+=(n-bright)*(.042+.016*Math.sin(t*343))*(pull+.81*push);
      }
      clank(.216,541,.12);clank(.355,362,.27);clank(.373,1031,.105);
      clank(.535,1263,.13);clank(.55,247,.33);clank(.579,647,.095);
    }
    return clip;
  });
}
