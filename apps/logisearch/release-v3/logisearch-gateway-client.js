import {routedText,ownerTextAvailable,inferTextProfile} from "./auto-text-router.mjs?v=20261231.focus7";
import { groundedAnswer } from './grounding.mjs';
import { saveResult,openSaved } from './saved.mjs';
export { saveResult,openSaved };
export { imageIdea,imagePrompt,imageLabel } from './image-prompt.mjs';
const cfg=globalThis.LOGISEARCH_BACKEND;
let pending,session,loader;
const fields={generate:'prompt',search:'query',image:'prompt'};
let healthPending,healthCached;
const serviceLabels={search:'La búsqueda con fuentes web está en pausa. No se realizará una consulta sin fuentes. Si solo necesitas una explicación conceptual o un borrador, abre Asistente de texto.',generate:'El asistente de texto está en pausa o no dispone de cuota gratuita. No se ha generado ninguna respuesta.',image:'La generación de imágenes está en pausa o no dispone de cuota gratuita.'};
export async function assertAvailability(action){
 const kind=action==='answer'?'search':action;
 if(!cfg?.endpoint||!Object.hasOwn(serviceLabels,kind))throw Error('Servicio no disponible.');
 let state;
 try{
  if(healthCached?.until>Date.now()) state=healthCached.value;
  else {
   if(!healthPending)healthPending=(async()=>{
    const r=await fetch(cfg.endpoint+'/health',{method:'GET',cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(6000)});
    if(!r.ok)throw Error('health unavailable');
    const data=await r.json();if(!data.available||typeof data.available[kind]!=='boolean')throw Error('health unavailable');
    healthCached={value:data.available,sharedConceptConfigured:data.sharedConceptConfigured===true,until:Date.now()+10000};return data.available;
   })().finally(()=>{healthPending=undefined});
   state=await healthPending;
  }
 }catch{const e=Error('No se pudo comprobar el estado del servicio. No se ha enviado ninguna consulta.');e.status=503;throw e;}
 if(state[kind]!==true){const e=Error(serviceLabels[kind]);e.status=503;throw e;}
}
const errText=(r,p)=>p?.error||(r.status===429?'Se ha agotado la cuota de hoy.':'El servicio no está disponible.');
const fetchJson=async(path,body,token)=>{
 const r=await fetch(cfg.endpoint+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(30000)});
 if(path==='/image'&&r.ok){const mime=r.headers.get('content-type');if(!/^image\/(png|jpeg|webp)$/.test(mime||''))throw Error('Imagen no válida.');return r.blob();}
 const data=await r.json().catch(()=>({}));
 if(!r.ok){const e=Error(errText(r,data));e.status=r.status;throw e;}return data;
};
function loadChallenge(){
 if(globalThis.turnstile)return Promise.resolve();
 if(!loader)loader=new Promise((res,rej)=>{
  const js=document.createElement('script');js.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';js.async=true;js.defer=true;
  const timer=setTimeout(()=>{js.remove();rej(Error('No se pudo cargar la verificación.'));},12000);
  js.onload=()=>{clearTimeout(timer);res()};js.onerror=()=>{clearTimeout(timer);js.remove();rej(Error('No se pudo cargar la verificación.'));};
  document.head.append(js);
 }).catch(e=>{loader=undefined;throw e});
 return loader;
}
function beginSession(){
 if(session?.expires>Date.now()+5_000)return Promise.resolve(session.token);
 if(!pending)pending=(async()=>{
  if(!cfg?.endpoint||!cfg?.sitekey)throw Error('La búsqueda no está disponible en este momento.');
  await loadChallenge();
  return await new Promise((resolve,reject)=>{
   const box=document.createElement('dialog');box.style.cssText='max-width:min(440px,92vw);border:1px solid #247a8b;border-radius:14px;background:#10202c;color:#edfaff;padding:1.35rem';box.setAttribute('aria-label','Verificación de LogiSearch');
   box.innerHTML='<h2>Activar búsqueda e IA</h2><p>Verificación de Cloudflare para proteger el servicio sujeto a disponibilidad y cuota gratuita. Evita incluir datos personales en las consultas.</p><div></div><p role="status" aria-live="polite"></p><button type="button">Cancelar</button>';
   const panel=box.querySelector('div'), status=box.querySelector('[role=status]');let id,settled=false;
   const done=(e,result)=>{if(settled)return;settled=true;clearTimeout(timer);if(id!==undefined)globalThis.turnstile.remove(id);box.close();box.remove();e?reject(e):resolve(result)};
   const timer=setTimeout(()=>done(Error('Verificación caducada. Vuelve a intentarlo.')),120000);
   box.querySelector('button').onclick=()=>done(Error('Verificación cancelada.'));
   box.addEventListener('cancel',e=>{e.preventDefault();done(Error('Verificación cancelada.'));});
   document.body.append(box);box.showModal();
   try{id=globalThis.turnstile.render(panel,{sitekey:cfg.sitekey,action:'logisearch_session',theme:'auto',callback:async response=>{
    status.textContent='Verificando acceso…';
    try{const x=await fetchJson('/session',{response});if(!x.token||!x.expires)throw Error('La sesión no se pudo abrir.');session=x;done(null,session.token);}catch(e){done(e);}
   },'error-callback':()=>done(Error('Cloudflare no pudo verificar la sesión.')),'expired-callback':()=>done(Error('Verificación caducada.'))});
   }catch(e){done(e);}
  });
 })().finally(()=>{pending=undefined;});
 return pending;
}
async function authorized(action,payload){
 const token=await beginSession();
 try{return await fetchJson('/'+action,payload,token);}catch(e){
  if(e.status!==401)throw e;
  session=undefined;return await fetchJson('/'+action,payload,await beginSession());
 }
}
export async function effectiveTextAvailability(profile='simple'){
 if(await ownerTextAvailable(profile))return;
 return assertAvailability('generate');
}
export async function sharedConceptAvailable(){try{await assertAvailability('generate');return healthCached?.sharedConceptConfigured===true}catch{return false}}
async function autoGenerate(prompt,profile,shared){
 return routedText(profile,prompt,async payload=>{await assertAvailability('generate');return authorized('generate',{...payload,...(shared??{})});});
}
export async function gateway(action,payload){
 if(action==='answer'){
  await assertAvailability('search');
  const result=await groundedAnswer((action,value)=>action==='generate'?autoGenerate(value.prompt,'evidence'):authorized(action,value),payload);
  await saveResult({kind:'search',label:payload.query,body:result.text});
  return result;
 }
 if(!Object.hasOwn(fields,action)||typeof payload?.[fields[action]]!=='string')throw Error('Solicitud no válida.');
 if(action==='generate'){const profile=payload.profile??inferTextProfile(payload.prompt);const shared=profile==='simple'&&payload.sharedConsent===true&&payload.sharedScope==='concept'&&typeof payload.sharedText==='string'&&new TextEncoder().encode(payload.sharedText).length<=2500?{sharedConsent:true,sharedScope:'concept',sharedText:payload.sharedText}:undefined;return autoGenerate(payload.prompt,profile,shared);}
 await assertAvailability(action);
 if(action==='image'){
  const blob=await authorized(action,{prompt:payload.prompt});
  await saveResult({kind:'image',label:payload.label??payload.prompt,blob});
  return URL.createObjectURL(blob);
 }
 return authorized(action,payload);
}
