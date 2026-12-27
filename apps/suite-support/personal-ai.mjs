/** Optional owner-only planner; only the existing synthetic catalog may be sent. */
const BASE='https://personal-ai-gateway.manuelalvarezdianez.workers.dev/v1';
export const MODEL='deepseek/deepseek-v4.1-flash-1214';
export const SESSION_KEY='msb.personal.ai.session.v1';
const n1=Object.freeze({
 vpn:{facts:'VPN no conecta, Internet funciona y reiniciar no solucionó el fallo.',checks:Object.freeze({ERROR:'Pide el código exacto del error de la VPN.',ALCANCE:'Comprueba si se reproduce en otros puestos de la misma sede.'})},
 mail:{facts:'Outlook no sincroniza pero el correo web sí funciona.',checks:Object.freeze({HORA:'Confirma desde qué hora no sincroniza Outlook.',ALCANCE:'Comprueba si afecta a más buzones de prueba.'})},
 printer:{facts:'Impresora de red con trabajos pendientes; no se sabe si afecta a más equipos.',checks:Object.freeze({ALCANCE:'Comprueba si otro puesto de prueba puede imprimir.',COLA:'Revisa si hay trabajos bloqueados en la cola de impresión.'})}
});
const plans=Object.freeze({
 vpn:Object.freeze({agent:'radar-l2',evidence:Object.freeze(['En un laboratorio, dos puestos sintéticos de la misma sede fallan tras un cambio confirmado.','El puesto de control de otra sede funciona.']),procedure:'L2_CHANGE'}),
 print:Object.freeze({agent:'linea-cero-n1',evidence:Object.freeze(['En una cola ficticia, solo un trabajo de prueba está bloqueado.','La impresora de control y los otros trabajos siguen disponibles.']),procedure:'PRINT_QUEUE'})
});
const planChoices=Object.freeze(['apply','observe']);
const validToken=t=>typeof t==='string'&&t.length>0&&t.length<=4096&&!/\s/.test(t);
export function sessionToken(storage){try{const token=storage.getItem(SESSION_KEY);return validToken(token)?token:null}catch{return null}}
const options=token=>({credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',headers:{Authorization:'Bearer '+token}});
async function readJson(r){
 if(!r.ok||!r.body)throw Error('Proveedor personal no disponible');
 const reader=r.body.getReader(),dec=new TextDecoder();let size=0,text='';
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>32768){await reader.cancel();throw Error('Resultado excede el límite')}text+=dec.decode(value,{stream:true})}return JSON.parse(text+dec.decode())}finally{reader.releaseLock()}
}
export async function probeSession(token,fetcher=fetch){
 if(!validToken(token))return false;
 try{const r=await fetcher(BASE+'/models',{...options(token),method:'GET',signal:AbortSignal.timeout(10000)});const j=await readJson(r);return Array.isArray(j.data)&&j.data.some(x=>x.id===MODEL)}catch{return false}
}
export function bindPersonalAvailability(button){
 const read=()=>{try{return sessionToken(window.localStorage)}catch{return null}};
 let checked=null,verified=null;
 async function refresh(){
  const token=read();
  if(token===checked)return;
  checked=token;verified=null;button.hidden=true;
  if(!token)return;
  const ok=await probeSession(token);
  if(token!==read())return;
  if(ok){verified=token;button.hidden=false}
 }
 button.hidden=true;
 window.addEventListener('pageshow',refresh);
 window.addEventListener('storage',e=>{if(e.key===SESSION_KEY||e.key===null)refresh()});
 refresh();
 return ()=>{const token=read();return token&&token===verified?token:null};
}
async function requestChoice(token,messages,field,allowed,fetcher,signal){
 if(!validToken(token))throw Error('Sesión personal no disponible');
 const cfg=options(token);
 const r=await fetcher(BASE+'/chat/completions',{...cfg,method:'POST',headers:{...cfg.headers,'Content-Type':'application/json'},signal:signal||AbortSignal.timeout(80000),
  body:JSON.stringify({model:MODEL,messages,max_tokens:256,temperature:0,stream:false,response_format:{type:'json_object'}})});
 const data=await readJson(r),choice=data?.choices?.[0],message=choice?.message;
 if(!choice||choice.finish_reason==='length'||choice.finish_reason==='tool_calls'||(message?.tool_calls!=null&&(!Array.isArray(message.tool_calls)||message.tool_calls.length>0)))throw Error('Resultado personal no válido');
 const raw=message?.content;
 if(typeof raw!=='string'||raw.length>384)throw Error('Resultado personal no válido');
 const obj=JSON.parse(raw);
 if(!obj||typeof obj!=='object'||Array.isArray(obj)||Object.keys(obj).length!==1||!Object.hasOwn(obj,field)||!allowed.includes(obj[field]))throw Error('Resultado personal fuera de catálogo');
 return obj[field];
}
export async function personalSuggestion(caseId,token,fetcher=fetch,signal){
 if(!Object.hasOwn(n1,caseId))throw Error('Caso sintético no admitido');
 const {facts,checks}=n1[caseId];
 const code=await requestChoice(token,[{role:'system',content:'Selecciona una comprobación para este ejemplo ficticio. Devuelve únicamente JSON con la propiedad code y uno de los valores permitidos.'},{role:'user',content:facts+' Opciones: '+JSON.stringify(checks)}],'code',Object.keys(checks),fetcher,signal);
 return {source:'deepseek-personal',model:MODEL,suggestion:checks[code]};
}
export async function personalPlan(caseId,token,fetcher=fetch,signal){
 if(!Object.hasOwn(plans,caseId))throw Error('Caso sintético no admitido');
 const planId=await requestChoice(token,[{role:'system',content:'Elige apply solo si la evidencia sintética respalda un cambio dirigido y reversible; observe significa recopilar más evidencia y no actuar. No ejecutas cambios. Devuelve únicamente JSON con la propiedad planId y uno de los valores apply u observe.'},{role:'user',content:JSON.stringify(plans[caseId])}],'planId',planChoices,fetcher,signal);
 return {source:'deepseek-personal',model:MODEL,planId};
}
