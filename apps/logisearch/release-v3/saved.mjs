import {createHistory} from './history-store.mjs';
const store=createHistory();
const kindLabel={search:'Búsqueda',image:'Imagen',route:'Ruta y cotización',rfq:'Solicitud de cotización'};
const make=(tag,label)=>{const el=document.createElement(tag);if(label)el.textContent=label;return el;};
function btn(label,fn){const b=make('button',label);b.type='button';b.onclick=fn;return b;}
function textLines(body,parent){
 for(const line of String(body??'').split('\n')){
  const m=line.match(/^\s*\d+\. \[([^\]]+)\]\(<(https:\/\/[^<>]+)>\)$/);
  if(m){
   const a=make('a',m[1]);a.href=m[2];a.target='_blank';a.rel='noopener noreferrer';parent.append(a,make('br'));
  }else parent.append(document.createTextNode(line+'\n'));
 }
}
function suggestedExt(type){return {'image/png':'png','image/webp':'webp','image/jpeg':'jpg'}[type]||'txt';}
export async function saveResult(item){
 try{await store.put(item);}
 catch(e){
  const notice=make('div',e?.message||'No se pudo guardar este resultado en el navegador.');
  notice.setAttribute('role','status');notice.style.cssText='position:fixed;z-index:3000;bottom:1rem;left:1rem;max-width:min(36rem,calc(100vw - 2rem));background:#182f42;color:white;padding:.8rem;border:1px solid #65d8eb;border-radius:10px';
  document.body.append(notice);setTimeout(()=>notice.remove(),6500);
 }
}
export async function openSaved(){
 if(document.querySelector('#logisearch-saved'))return;
 const dialog=make('dialog');dialog.id='logisearch-saved';dialog.setAttribute('aria-label','Historial guardado de LogiSearch');
 dialog.style.cssText='width:min(720px,92vw);max-height:85dvh;box-sizing:border-box;overflow:auto;background:#10202c;color:#edfaff;border:1px solid #247a8b;border-radius:14px;padding:1.1rem';
 const list=make('div'), detail=make('div'), message=make('p');
 message.setAttribute('role','status');
 let objectUrl;
 function resetDetail(){if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=undefined;detail.replaceChildren();}
 dialog.addEventListener('close',()=>{resetDetail();dialog.remove();});
 dialog.append(make('h2','Historial guardado'),make('p','Se guarda en este navegador, no se sincroniza. Puedes descargar o eliminar cada resultado.'),btn('Cerrar',()=>dialog.close()),message,list,detail);
 document.body.append(dialog);dialog.showModal();
 let available=40;
 async function renderList(){
  const rows=await store.list(available+1);list.replaceChildren();
  if(!rows.length)list.append(make('p','Aún no hay resultados guardados en este navegador.'));
  for(const item of rows.slice(0,available)){
   const row=make('p');
   const label=kindLabel[item.kind]+' · '+new Date(item.created).toLocaleString('es-ES')+' · '+item.label.slice(0,86);
   row.append(btn(label,()=>open(item.id).catch(error=>{message.textContent=error.message;})));
   list.append(row);
  }
  if(rows.length>available)list.append(btn('Ver más',()=>{available+=40;renderList().catch(error=>{message.textContent=error.message;});}));
 }
 async function open(id){
  const item=await store.get(id);if(!item)return;
  resetDetail();
  detail.append(make('h3',item.label));
  if(item.blob){objectUrl=URL.createObjectURL(item.blob);const img=make('img');img.src=objectUrl;img.alt=item.label;img.style.cssText='display:block;max-width:100%;max-height:54vh;object-fit:contain';detail.append(img);}
  else{const pre=make('pre');pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55';textLines(item.body,pre);detail.append(pre);}
  detail.append(btn('Descargar',()=>{
   const blob=item.blob??new Blob([item.label+'\n\n'+item.body],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob);
   const a=make('a');a.href=url;a.download='logisearch-'+item.kind+'-'+item.created+'.'+suggestedExt(blob.type);a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }),btn('Eliminar',async()=>{
   try{await store.remove(id);resetDetail();await renderList();message.textContent='Resultado eliminado de este navegador.';}catch(error){message.textContent=error.message;}
  }));
  detail.scrollIntoView({block:'nearest'});
 }
 try{await renderList();}catch(e){message.textContent=e.message;}
}
