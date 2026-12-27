// LogiSearch: modo textual personal. No usa el Worker público ni expone su clave.
export const PERSONAL_MODEL='deepseek/deepseek-v4.1-flash-1214';
export const PERSONAL_SESSION_KEY='msb.personal.ai.session.v1';
const base='https://personal-ai-gateway.manuelalvarezdianez.workers.dev/v1';
const ownerOrigin='https://manuelalvarez.dev';

export function readPersonalSession(){
 try {
  if(globalThis.location?.origin!==ownerOrigin)return null;
  const session=globalThis.localStorage.getItem(PERSONAL_SESSION_KEY);
  return typeof session==='string'&&session.trim()?session.trim():null;
 }catch{return null;}
}

function errorMessage(status){
 if(status===401||status===403)return 'Sesión personal no válida. Vuelve a activar tu IA personal en la configuración común.';
 if(status===429)return 'Cuota gratuita de DeepSeek agotada o servicio ocupado. No se ha usado otro proveedor.';
 return 'La IA personal no está disponible (HTTP '+status+'). No se ha usado otro proveedor.';
}

export async function generatePersonalText(system,text,{readSession=readPersonalSession,request=globalThis.fetch}={}){
 const token=readSession();
 if(!token)throw Error('Activa tu sesión personal antes de generar texto.');
 if(typeof system!=='string'||typeof text!=='string'||!text.trim()||text.length>2500)throw Error('Solicitud no válida.');
 const options={headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'};
 let catalog;
 try{catalog=await request(base+'/models',{...options,signal:AbortSignal.timeout(10000)});}
 catch{throw Error('No se pudo validar la sesión personal. No se ha enviado ninguna consulta.');}
 if(!catalog.ok)throw Error(errorMessage(catalog.status));
 const models=await catalog.json().catch(()=>null);
 if(!Array.isArray(models?.data)||!models.data.some(item=>item?.id===PERSONAL_MODEL))throw Error('DeepSeek 1214 no está disponible en el catálogo personal. No se ha enviado ninguna consulta.');
 if(readSession()!==token)throw Error('La sesión personal ha cambiado. No se ha enviado ninguna consulta.');
 let response;
 try{response=await request(base+'/chat/completions',{
  ...options,method:'POST',headers:{...options.headers,'Content-Type':'application/json'},signal:AbortSignal.timeout(120000),
  body:JSON.stringify({model:PERSONAL_MODEL,messages:[{role:'system',content:system},{role:'user',content:text}],stream:false,temperature:0.3,max_tokens:4096})
 });}catch{throw Error('No se completó el servicio de IA personal. No se ha usado otro proveedor.');}
 if(!response.ok)throw Error(errorMessage(response.status));
 const data=await response.json().catch(()=>null),choice=data?.choices?.[0];
 if(choice?.finish_reason&&choice.finish_reason!=='stop')throw Error('DeepSeek devolvió una respuesta incompleta. Reintenta con una indicación más concreta.');
 const content=choice?.message?.content;
 if(typeof content!=='string'||!content.trim())throw Error('DeepSeek no devolvió texto. Inténtalo más tarde.');
 return {text:content.trim()};
}
