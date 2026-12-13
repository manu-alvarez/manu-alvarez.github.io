const dbName='logisearch-private-history-v1',storeName='entries';
const maxBytes=80*1024*1024;
const imgTypes=['image/jpeg','image/png','image/webp'];
const idbResult=req=>new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
const idbDone=tx=>new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('Transacción cancelada.'));tx.onerror=()=>reject(tx.error);});
const sizeOf=x=>new TextEncoder().encode(JSON.stringify(x)).length;
export function createHistory(factory=globalThis.indexedDB,capacity=maxBytes){
 let opened;
 async function db(){
  if(!factory)throw Error('El navegador no permite guardar el historial.');
  if(!opened){
   const req=factory.open(dbName,1);
   req.onupgradeneeded=()=>{req.result.createObjectStore(storeName,{keyPath:'id'}).createIndex('created','created');};
   opened=idbResult(req).then(database=>{database.onversionchange=()=>{database.close();opened=undefined;};return database;},e=>{opened=undefined;throw e;});
  }
  return opened;
 }
 async function put({kind,label,body,blob}){
  if(!['search','image','route','rfq'].includes(kind))throw Error('Tipo de historial no válido.');
  if(kind==='image'&&(!blob||!imgTypes.includes(blob.type)||!blob.size||blob.size>8_000_000))throw Error('Imagen no guardable.');
  if(kind!=='image'&&typeof body!=='string')throw Error('Resultado no válido.');
  const fields={kind,label:String(label||'Sin título').trim().slice(0,2000),body,blob:kind==='image'?blob:undefined};
  const bytes=(blob?.size??0)+sizeOf({...fields,blob:undefined});
  if(bytes>capacity)throw Error('El resultado supera el espacio local disponible.');
  const item={...fields,id:globalThis.crypto.randomUUID(),created:Date.now(),bytes};
  const tx=(await db()).transaction(storeName,'readwrite'), store=tx.objectStore(storeName);
  const done=idbDone(tx);
  let tooBig=false;
  const cursor=store.openCursor();let total=0;
  cursor.onsuccess=()=>{
   const step=cursor.result;
   if(step){total+=step.value.bytes||0;step.continue();return;}
   if(total+bytes>capacity){tooBig=true;tx.abort();return;}
   store.put(item);
  };
  try{await done;}catch(e){if(tooBig)throw Error('Historial lleno. Descarga o borra resultados para liberar espacio.');throw e;}
  return item;
 }
 async function list(limit=40){
  const tx=(await db()).transaction(storeName,'readonly'), req=tx.objectStore(storeName).index('created').openCursor(null,'prev');
  return new Promise((resolve,reject)=>{
   const items=[];req.onerror=()=>reject(req.error);
   req.onsuccess=()=>{const c=req.result;if(!c||items.length>=limit){resolve(items);return;}const {blob,body,...meta}=c.value;items.push(meta);c.continue();};
  });
 }
 async function get(id){return idbResult((await db()).transaction(storeName,'readonly').objectStore(storeName).get(id));}
 async function remove(id){
  const tx=(await db()).transaction(storeName,'readwrite'), done=idbDone(tx);tx.objectStore(storeName).delete(id);await done;
 }
 return {put,list,get,remove};
}
