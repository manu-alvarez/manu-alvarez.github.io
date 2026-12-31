// Public keyless SANA endpoint verified separately; never automatic fallback.
// Provider URL contains the prompt, so users must explicitly consent to public text only.
const HOST='https://image.pollinations.ai/prompt/';
const MAX=8_000_000;
function waitText(value){if(!value)return 'Espera al menos 45 segundos antes de probar de nuevo.';const n=/^\d+$/.test(value)?Number(value):Math.ceil((Date.parse(value)-Date.now())/1000);return Number.isFinite(n)&&n>0?'Espera '+Math.max(1,n)+' segundos antes de probar de nuevo.':'Espera al menos 45 segundos antes de probar de nuevo.';}
function validMagic(b,type){
 return type==='image/jpeg'&&b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255||
 type==='image/png'&&b.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v)||
 type==='image/webp'&&b.length>=12&&String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP';
}
export async function generateSanaImage(prompt,{fetcher=globalThis.fetch,timeout=55000}={}){
 const text=String(prompt??'').trim();
 if(!text||new TextEncoder().encode(text).length>2000)throw Error('Descripción no válida o demasiado larga.');
 const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),timeout);
 try{
  const url=HOST+encodeURIComponent(text)+'?width=512&height=512';
  const r=await fetcher(url,{method:'GET',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal:ac.signal});
  if(r.status===429)throw Error('SANA Free: límite temporal alcanzado. '+waitText(r.headers.get('Retry-After')));
  if(!r.ok)throw Error('SANA Free no disponible (HTTP '+r.status+'). No se enviará la consulta a otro proveedor automáticamente.');
  const type=(r.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
  if(!['image/jpeg','image/png','image/webp'].includes(type))throw Error('SANA no devolvió un formato de imagen válido.');
  const length=Number(r.headers.get('Content-Length'));if(length>MAX)throw Error('Imagen demasiado grande.');
  const reader=r.body?.getReader();if(!reader)throw Error('No se pudo leer la imagen de forma segura.');
  let count=0,chunks=[];
  while(true){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>MAX){await reader.cancel();throw Error('Imagen demasiado grande.')}chunks.push(value)}
  const data=new Uint8Array(count);let i=0;for(const chunk of chunks){data.set(chunk,i);i+=chunk.byteLength}
  if(!validMagic(data,type))throw Error('Respuesta no válida: los bytes no corresponden a una imagen.');
  return new Blob([data],{type});
 }catch(error){if(ac.signal.aborted)throw Error('SANA no respondió a tiempo. No se realizará un reintento automático.');throw error}finally{clearTimeout(timer)}
}
