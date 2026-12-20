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
 const key='suite-soporte-sound-v1';
 let active=false,ctx,resuming=false,lastCue=-Infinity;
 try{active=sessionStorage.getItem(key)==='on';}catch{}
 function update(){
  sound.setAttribute('aria-pressed',String(active));
  sound.querySelector('span').textContent=active?'· Sí':'· No';
 }
 function saveSetting(){
  try{sessionStorage.setItem(key,active?'on':'off');}catch{}
  update();
 }
 sound.hidden=false;update();
 function play(kind){
  if(!active||ctx?.state!=='running')return;
  const now=performance.now();
  // One sound per gesture (e.g. select click + change, or submit + saved).
  if(now-lastCue<105)return;
  lastCue=now;
  try{
   const t=ctx.currentTime,osc=ctx.createOscillator(),gain=ctx.createGain();
   const note={
    tap:[680,520,.065,.09],select:[760,565,.075,.08],enable:[620,835,.10,.10],
    save:[530,740,.12,.10],decision:[625,465,.12,.10],
    triaje:[560,760,.095,.085],radar:[740,540,.095,.085],resolucion:[650,940,.10,.085]
   }[kind]||[680,520,.065,.09];
   const [start,end,duration,volume]=note;
   osc.type='sine';
   osc.frequency.setValueAtTime(start,t);
   osc.frequency.exponentialRampToValueAtTime(end,t+duration*.75);
   gain.gain.setValueAtTime(.0001,t);
   gain.gain.exponentialRampToValueAtTime(volume,t+.008);
   gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
   osc.connect(gain);gain.connect(ctx.destination);
   osc.addEventListener('ended',()=>{osc.disconnect();gain.disconnect();},{once:true});
   osc.start(t);osc.stop(t+duration+.01);
  }catch{/* Audio does not block the operation. */}
 }
 async function playFromGesture(kind){
  if(!active||resuming)return;
  if(ctx?.state==='running'){play(kind);return;}
  resuming=true;
  try{
   // Instantiate/resume only when the user has interacted with this page.
   if(!ctx||ctx.state==='closed')ctx=new Audio();
   if(ctx.state!=='running')await ctx.resume();
   play(kind);
  }catch{/* Safari may suspend audio again; retry on the next gesture. */}
  finally{resuming=false;}
 }
 sound.addEventListener('click',()=>{
  active=!active;saveSetting();
  if(active){lastCue=-Infinity;void playFromGesture('enable');}
 });
 document.addEventListener('click',e=>{
  if(!e.isTrusted)return;
  const card=e.target.closest?.('a[data-suite-cue]');
  if(card&&active&&!e.defaultPrevented&&e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&(!card.target||card.target==='_self')&&!card.hasAttribute('download')){
   e.preventDefault();
   const target=card.href;
   void playFromGesture(card.dataset.suiteCue);
   // Allow the short cue to start before a same-tab navigation.
   setTimeout(()=>location.assign(target),115);
   return;
  }
  const el=e.target.closest?.('button, summary, select, input[type="checkbox"]');
  if(!el||el===sound||el.matches(':disabled,[aria-disabled="true"]'))return;
  void playFromGesture(el.matches('select')?'select':'tap');
 });
 document.addEventListener('change',e=>{
  if(e.target.matches?.('select')&&!e.target.disabled)void playFromGesture('select');
 });
 document.addEventListener('suite-feedback',ev=>{
  if(ev.detail==='save'||ev.detail==='decision')void playFromGesture(ev.detail);
 });
})();
