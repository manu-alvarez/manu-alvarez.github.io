'use strict';
(()=>{
 const bridge=document.getElementById('bridge-badge');
 const sound=document.getElementById('sound-toggle');
 function refreshBridge(){
  if(!bridge)return;
  const count=window.SuiteHandoff?.read().length||0;
  bridge.hidden=count===0;
  bridge.textContent=count?'N1 → L2 · '+count:'';
 }
 refreshBridge();
 window.addEventListener('pageshow',refreshBridge);
 document.addEventListener('suite-handoff-changed',refreshBridge);
 if(matchMedia('(pointer:fine) and (hover:hover) and (prefers-reduced-motion:no-preference)').matches){
  for(const panel of document.querySelectorAll('.panel:not(.comparison)')){
   let frame=0,coords;
   panel.addEventListener('pointermove',ev=>{
    if(ev.pointerType!=='mouse')return;
    coords=[ev.clientX,ev.clientY];
    if(!frame)frame=requestAnimationFrame(()=>{
     const box=panel.getBoundingClientRect();frame=0;
     panel.style.setProperty('--spot-x',coords[0]-box.left+'px');
     panel.style.setProperty('--spot-y',coords[1]-box.top+'px');
    });
   },{passive:true});
   panel.addEventListener('pointerleave',()=>{
    cancelAnimationFrame(frame);frame=0;panel.style.removeProperty('--spot-x');panel.style.removeProperty('--spot-y');
   },{passive:true});
  }
 }
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(!Audio||!sound)return;
 let active=false,ctx;
 sound.hidden=false;
 sound.addEventListener('click',async()=>{
  if(active){active=false;sound.setAttribute('aria-pressed','false');sound.querySelector('span').textContent='· No';return;}
  sound.disabled=true;
  try{
   ctx||=new Audio();
   if(ctx.state!=='running')await ctx.resume();
   active=ctx.state==='running';
  }catch{active=false;}
  finally{sound.setAttribute('aria-pressed',String(active));sound.querySelector('span').textContent=active?'· Sí':'· No';sound.disabled=false;}
 });
 document.addEventListener('suite-feedback',ev=>{
  if(!active||ctx?.state!=='running')return;
  try{
   const t=ctx.currentTime,osc=ctx.createOscillator(),gain=ctx.createGain();
   osc.frequency.setValueAtTime(ev.detail==='decision'?610:490,t);
   osc.frequency.exponentialRampToValueAtTime(ev.detail==='decision'?480:360,t+.08);
   gain.gain.setValueAtTime(.0001,t);
   gain.gain.exponentialRampToValueAtTime(.032,t+.012);
   gain.gain.exponentialRampToValueAtTime(.0001,t+.12);
   osc.connect(gain);gain.connect(ctx.destination);
   osc.addEventListener('ended',()=>{osc.disconnect();gain.disconnect();},{once:true});
   osc.start(t);osc.stop(t+.13);
  }catch{/* Audio is independent of the operation. */}
 });
})();
