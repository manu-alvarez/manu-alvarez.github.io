// One public UI. Owner routing uses only the existing API host's HttpOnly cookie.
// No browser token, model selection, secret, history or document transfer.
const OWNER_ORIGIN='https://msbross.me';
const OWNER_BASE='https://api.msbross.me/msb-owner/v1/logisearch';
export const PROFILES=Object.freeze(['evidence','technical','simple']);
const timeout=ms=>AbortSignal.timeout(ms);
function profileValid(profile){if(!PROFILES.includes(profile))throw Error('Perfil no válido.');return profile}
export function inferTextProfile(prompt){
 const p=String(prompt??'').toLowerCase();
 return /\b(?:fragmentos web|fuentes web|cita literal|evidencia|evidence)\b/u.test(p)?'evidence':/\b(?:json|c[oó]digo|script|c[aá]lculo|procedimiento|documentaci[oó]n|t[eé]cnico|normativa)\b/u.test(p)?'technical':'simple';
}
export async function ownerTextAvailable(profile,{request=globalThis.fetch,origin=globalThis.location?.origin}={}){
 profileValid(profile);
 if(origin!==OWNER_ORIGIN)return false;
 try{
  const res=await request(OWNER_BASE+'/status',{method:'GET',credentials:'include',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:timeout(5000)});
  if(!res.ok)return false;
  const data=await res.json();return data?.available===true&&Array.isArray(data.profiles)&&data.profiles.includes(profile);
 }catch{return false}
}
export async function routedText(profile,prompt,publicGenerate,{request=globalThis.fetch,origin=globalThis.location?.origin,requestId=()=>crypto.randomUUID()}={}){
 profileValid(profile);
 if(typeof prompt!=='string'||!prompt.trim()||new TextEncoder().encode(prompt).length>12000)throw Error('Consulta no válida o demasiado extensa.');
 // Guest/Pages: same existing public path. No owner call unless the exact same-site status verifies capability.
 if(!await ownerTextAvailable(profile,{request,origin}))return publicGenerate({prompt});
 let res;
 try{res=await request(OWNER_BASE+'/assist',{method:'POST',credentials:'include',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},signal:timeout(120000),body:JSON.stringify({profile,prompt,consent:true,request_id:requestId()})})}
 catch{throw Error('No se pudo completar la ruta de IA vinculada. No se reenviará automáticamente la consulta.')}
 const body=await res.json().catch(()=>null);
 if(!res.ok){
  // A verified, explicit pre-provider 503 means input did not reach any model.
  if(res.status===503&&body?.dispatched===false)return publicGenerate({prompt});
  const message=res.status===401||res.status===403?'La sesión vinculada ya no está disponible.':res.status===429?'La cuota gratuita de la ruta vinculada no está disponible.':'La ruta de IA vinculada no ha respondido correctamente.';
  throw Error(message+' No se reenviará automáticamente la consulta.');
 }
 if(typeof body?.text!=='string'||!body.text.trim()||typeof body?.model!=='string'||body.model.length>160)throw Error('Respuesta de la IA vinculada no válida. No se reenviará automáticamente la consulta.');
 return {text:body.text,model:body.model};
}
