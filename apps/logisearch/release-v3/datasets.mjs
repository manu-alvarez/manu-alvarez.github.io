// Public EU catalogue read-only; never sends a query until explicit user submit and consent.
const ENDPOINT='https://data.europa.eu/api/hub/search/search';
const MAX_RESULTS=5, MAX_BYTES=2_000_000;
const clean=(value,max)=>typeof value==='string'?value.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,max):'';
const localized=(value,max)=>clean(typeof value==='string'?value:value&&typeof value==='object'?(value.es??value.en??Object.values(value).find(x=>typeof x==='string')):'',max);
export function parseDatasets(data){
  if(!Array.isArray(data?.result?.results))throw Error('Respuesta no válida del catálogo.');
  return data.result.results.slice(0,MAX_RESULTS).flatMap(row=>{
    const id=typeof row?.id==='string'?row.id:'';
    if(!/^[A-Za-z0-9._~%-]{1,250}$/.test(id)||id==='.'||id==='..')return [];
    const title=localized(row.title,300);
    if(!title)return [];
    return [{title,url:'https://data.europa.eu/data/datasets/'+encodeURIComponent(id)+'?locale=es',content:localized(row.description,700),publisher:localized(row.publisher?.name,200),modified:clean(row.modified,40)}];
  });
}
async function readBounded(response){
  const declared=Number(response.headers.get('content-length'));
  if(Number.isFinite(declared)&&declared>MAX_BYTES)throw Error('La respuesta es demasiado extensa. Prueba con un término más específico.');
  if(!response.body?.getReader)throw Error('Este navegador no permite la lectura limitada. Usa el enlace al catálogo oficial.');
  const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
  let bytes=0,raw='';
  try{
    for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>MAX_BYTES){await reader.cancel();throw Error('La respuesta es demasiado extensa. Prueba con un término más específico.');}raw+=decoder.decode(value,{stream:true});}
    return JSON.parse(raw+decoder.decode());
  }finally{reader.releaseLock();}
}
export async function searchCatalogue(query,consent,fetcher=globalThis.fetch){
  if(typeof query!=='string'||!query.trim()||query.trim().length>120||consent!==true)throw Error('Introduce un concepto público de hasta 120 caracteres y confirma el envío.');
  if(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/.test(query))throw Error('No incluyas direcciones de correo electrónico ni datos personales.');
  const url=new URL(ENDPOINT);
  url.search=new URLSearchParams({q:query.trim(),filters:'dataset',limit:String(MAX_RESULTS)}).toString();
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
    const response=await fetcher(url.href,{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',headers:{Accept:'application/json'},signal:controller.signal});
    if(response.status===429)throw Error('El catálogo limita temporalmente las consultas. Inténtalo más tarde.');
    if(!response.ok)throw Error('El catálogo europeo no ha respondido correctamente.');
    return {results:parseDatasets(await readBounded(response)),retrievedAt:new Date().toISOString()};
  }catch(err){
    if(controller.signal.aborted)throw Error('La consulta ha tardado demasiado. Inténtalo de nuevo o abre el catálogo oficial.');
    if(err instanceof TypeError)throw Error('No se pudo conectar al catálogo europeo. Puedes abrir el portal oficial directamente.');
    throw err;
  }finally{clearTimeout(timer);}
}
if(typeof document!=='undefined'){
  const q=document.querySelector('#query'),consent=document.querySelector('#consent'),form=document.querySelector('#form'),submit=document.querySelector('#submit'),answer=document.querySelector('#answer'),status=document.querySelector('#status'),results=document.querySelector('#results'),retrieved=document.querySelector('#retrieved');
  const node=(tag,value,className)=>{const x=document.createElement(tag);if(value)x.textContent=value;if(className)x.className=className;return x};
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(!q.value.trim()||!consent.checked||submit.disabled)return;
    const query=q.value.trim();
    consent.checked=false;submit.disabled=true;answer.hidden=true;results.replaceChildren();status.dataset.error='false';status.textContent='Consultando el catálogo europeo…';
    try{
      const data=await searchCatalogue(query,true);
      for(const row of data.results){
        const card=node('article','','card'),h=node('h3',row.title),meta=node('p','Fuente: data.europa.eu'+(row.publisher?' · '+row.publisher:'')+(row.modified?' · Modificación indicada: '+row.modified.slice(0,10):''),'meta'),a=node('a','Abrir ficha oficial ↗');
        a.href=row.url;a.target='_blank';a.rel='noopener noreferrer';
        card.append(h,meta,node('p',row.content||'Sin descripción en esta ficha.'),a);results.append(card);
      }
      if(!results.children.length)results.append(node('p','No se han encontrado fichas para esta consulta.'));
      retrieved.textContent='Consulta realizada: '+new Date(data.retrievedAt).toLocaleString('es-ES')+' · Metadatos de fuentes públicas, no verificación de mercado.';
      answer.hidden=false;status.textContent='Consulta completada.';
    }catch(err){status.dataset.error='true';status.textContent=String(err?.message||'No se pudo consultar el catálogo.').slice(0,320);}
    finally{submit.disabled=false;}
  });
}