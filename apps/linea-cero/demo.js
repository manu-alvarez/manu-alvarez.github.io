
'use strict';
const cases={
 vpn:{lines:[['Usuario','Desde esta mañana la VPN da error al conectar. Internet sí funciona.'],['Helpdesk','¿Has reiniciado el equipo y probado otra red?'],['Usuario','Sí, reinicié y probé con el móvil. Sigue igual. No apunté el código del error.']],title:'VPN no conecta desde esta mañana',steps:'Internet funciona. La conexión VPN sigue fallando tras reiniciar el equipo y probar con otra red.',missing:'Código exacto del error de la VPN.',route:'Redes L2'},
 mail:{lines:[['Usuario','En el navegador veo el correo, pero Outlook no descarga mensajes nuevos.'],['Helpdesk','¿Has abierto de nuevo Outlook?'],['Usuario','Sí. Sigue igual y no sé desde qué hora dejó de sincronizar.']],title:'Outlook no sincroniza; webmail disponible',steps:'El correo funciona en el navegador. Reiniciar Outlook no solucionó el fallo de sincronización.',missing:'Hora aproximada de inicio.',route:'Mensajería L2'},
 printer:{lines:[['Usuario','No sale nada por la impresora de la oficina desde mi equipo.'],['Helpdesk','¿Ves trabajos pendientes en la cola?'],['Usuario','Sí, tengo dos trabajos pendientes. No sé si les pasa a otros.']],title:'Trabajos pendientes en impresora de red',steps:'El usuario ve dos trabajos en espera. No está confirmado si afecta a más equipos.',missing:'Comprobar si otro equipo puede imprimir.',route:'Soporte de puesto'}
};
const $=id=>document.getElementById(id);
let state='idle',tickets=[], notesDraft=false;
const suggestedChecks={vpn:'Pide el código exacto del error de la VPN.',mail:'Confirma desde qué hora no sincroniza Outlook.',printer:'Comprueba si otro puesto de prueba puede imprimir.'};
let aiRevision=0,aiPending=false,personalAccess=null,personalPlanner=null;
const personalButton=$('ai-personal');
new MutationObserver(()=>{$('ai-personal-label').hidden=personalButton.hidden}).observe(personalButton,{attributes:true,attributeFilter:['hidden']});
// Import has no external request; only a validated owner session enables this control.
import('/apps/suite-support/personal-ai.mjs?v=1').then(m=>{personalAccess=m.bindPersonalAvailability(personalButton);personalPlanner=m.personalSuggestion;}).catch(()=>{});
function resetAi(show=false){
 aiRevision++;aiPending=false;
 $('ai-panel').hidden=!show;
 $('ai-check').disabled=personalButton.disabled=false;
 $('ai-result').hidden=true;
 $('ai-result').textContent='';
}
async function suggestCheck(personal=false){
 const preset=$('case').value;
 if(!Object.hasOwn(suggestedChecks,preset)||state!=='review'||notesDraft||aiPending)return;
 const revision=++aiRevision;
 aiPending=true;$('ai-check').disabled=personalButton.disabled=true;
 const status=$('ai-result');status.hidden=false;status.textContent=personal?'DeepSeek personal analiza el caso ficticio…':'Buscando una comprobación…';
 let result={source:'rules',suggestion:suggestedChecks[preset]};
 try{
   if(personal){
     const token=personalAccess?.();if(!token||!personalPlanner)throw Error('Sesión personal no disponible');
     result=await personalPlanner(preset,token);
   }else{
   const url=new URL('https://suite-soporte-ia.manuelalvarezdianez.workers.dev/v1/suggest');
   url.searchParams.set('case',preset);
   const response=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(10000),redirect:'error'});
   if(response.ok){
     const data=await response.json();
     if(data&&typeof data.suggestion==='string'&&data.suggestion.length<=180&&['cloudflare-ai','openrouter-free','rules'].includes(data.source))result=data;
   }
   }
 }catch{}
 if(revision!==aiRevision)return;
 status.textContent=(result.source==='rules'?(personal?'DeepSeek personal no disponible. Sugerencia por reglas (sin otra IA): ':'Sugerencia por reglas: '):result.source==='deepseek-personal'?'Sugerencia de DeepSeek V4.1 Flash 1214 · personal: ':'Sugerencia de IA: ')+result.suggestion;
 aiPending=false;$('ai-check').disabled=personalButton.disabled=false;
}
$('ai-check').addEventListener('click',()=>suggestCheck(false));
personalButton.addEventListener('click',()=>suggestCheck(true));
const example='Desde esta mañana no puedo entrar en la VPN; reinicié y sigue igual';
function draftNotes(text){
  const evidence=[];
  const services=[
    {label:'VPN',pattern:/\bVPN\b/iu,route:'Redes L2'},
    {label:'Correo',pattern:/\b(?:Outlook|correo|webmail)\b/iu,route:'Mensajería L2'},
    {label:'Impresión',pattern:/\bimpresora\b/iu,route:'Soporte de puesto'}
  ];
  const hits=services.flatMap(service=>{
    const literal=text.match(service.pattern)?.[0];
    return literal?[{...service,literal}]:[];
  });
  hits.forEach(hit=>evidence.push('Servicio mencionado: «'+hit.literal+'»'));
  const sites=[...text.matchAll(/(?:^|[.;\n])\s*sede(?: confirmada)?[ \t]*:[ \t]*(Norte|Centro|Madrid|Barcelona|Zaragoza|Sevilla)[ \t]*(?=$|[.;\n])/giu)];
  const site=sites.length===1?sites[0][1]:'';
  if(site)evidence.push('Sede indicada: «'+site+'»');
  const symptom=text.match(/(?:^|[;,.!?]\s*|(?:esta mañana|ayer)\s+)(no puedo entrar(?: en la VPN)?|no conecta|no sincroniza|no puedo imprimir)(?=$|[;,.!?\s])/iu)?.[1];
  if(symptom)evidence.push('Síntoma: «'+symptom+'»');
  const checked=text.match(/(?:^|[;,.!]\s*)\s*((?:sí,?\s+)?(?:yo\s+)?reinicié)(?=\s|[;,.!]|$)/iu)?.[1];
  if(checked)evidence.push('Comprobación: «'+checked+'»');
  const time=text.match(/^desde (?:esta mañana|ayer)\b/iu)?.[0];
  if(time)evidence.push('Inicio indicado: «'+time+'»');
  const scope=text.match(/(?:^|[;,.!]\s*)\s*(solo me afecta a mí|también afecta a mis compañeros)(?=$|[;,.!])/iu)?.[1];
  const code=text.match(/\bcódigo de error[ \t]*:[ \t]*([A-Z]+[0-9][A-Z0-9-]*|[0-9]{3,})\b/iu)?.[1];
  if(scope)evidence.push('Alcance indicado: «'+scope+'»');
  if(code)evidence.push('Código de error: «'+code+'»');
  return {
    title:hits.length===1?'Revisar incidencia: '+hits[0].label:'Incidencia por clasificar',
    steps:text, site, evidence, route:hits.length===1?hits[0].route:'Soporte de puesto',
    missing:[!site&&'Sede',!scope&&'Alcance',!code&&'Código de error, si aparece'].filter(Boolean).join(' · ')
  };
}
function phase(i){[...$('flow').children].forEach((el,k)=>{el.classList.toggle('current',k===i);if(k===i)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');});}
function log(text){const item=document.createElement('li');item.textContent=text;$('log').append(item);}
function notice(text,kind='empty'){$('status').className=kind;$('status').textContent=text;}
function stage(key,text){
 const node=$('draft-stage');node.dataset.stage=key;
 if(node.textContent!==text)node.textContent=text;
}
function previewNotes(){
 const list=$('live-signals');list.replaceChildren();
 const text=$('notes').value.trim();
 const c=text?draftNotes(text):null;
 const source=c?[...c.evidence,...(c.site?[]:['Sede por confirmar'])]:['Escribe notas o carga el ejemplo.'];
 for(const signal of source){const li=document.createElement('li');li.textContent=signal;list.append(li);}
}
function idle(text){stage('idle','Sin borrador');resetAi();state='idle';phase(0);$('ticket').hidden=true;$('fields').disabled=false;$('approve').checked=false;$('save').disabled=true;$('discard').disabled=false;notice(text);}
function renderCall(){const node=$('call');node.replaceChildren();const notes=$('case').value==='notes';node.hidden=notes;$('notes-panel').hidden=!notes;$('generate').disabled=notes&&!$('notes').value.trim();if(notes){previewNotes();return;}for(const [n,[who,msg]] of cases[$('case').value].lines.entries()){const p=document.createElement('p');p.className=who==='Helpdesk'?'utterance agent':'utterance';const b=document.createElement('b');b.textContent=who==='Helpdesk'?'Soporte N1':who;const stamp=document.createElement('time');stamp.className='line-time';stamp.dateTime='PT'+n*12+'S';stamp.textContent='00:'+String(n*12).padStart(2,'0');stamp.title='Tiempo simulado';b.append(stamp);const bubble=document.createElement('span');bubble.textContent=msg;p.append(b,bubble);node.append(p);}}
function handoffForm(ticket){
 const form=document.createElement('form');form.className='fields';
 const intro=document.createElement('p');intro.className='sub';intro.textContent='Solo se envían categorías ficticias. Las notas y el resumen se quedan aquí.';
 function add(labelText,items,blank){
   const label=document.createElement('label'),select=document.createElement('select');
   select.style.width='100%';
   const list=Object.entries(items);
   if(blank!==null)list.unshift(['',blank]);
   for(const [code,text] of list){const option=document.createElement('option');option.value=code;option.textContent=text;select.append(option);}
   label.append(labelText+' ',select);form.append(label);return select;
 }
 form.append(intro);
 const service=add('Servicio de prueba',SuiteHandoff.catalog.service,'Selecciona un servicio');
 const site=add('Sede de prueba',SuiteHandoff.catalog.site,'Por confirmar');
 const symptom=add('Síntoma de prueba',{},'Por confirmar');
 const savedService={vpn:'vpn',mail:'mail',printer:'print'}[ticket.preset];
 if(savedService)service.value=savedService;
 function fillSymptoms(){
   symptom.options.length=1;
   for(const code of SuiteHandoff.symptoms(service.value)){const opt=document.createElement('option');opt.value=code;opt.textContent=SuiteHandoff.catalog.symptom[code];symptom.append(opt);}
 }
 fillSymptoms();
 service.addEventListener('change',fillSymptoms);
 service.required=true;
 const status=document.createElement('p');status.setAttribute('role','status');
 const button=document.createElement('button');button.type='submit';button.textContent='Enviar a Radar L2';
 form.append(button,status);
 form.addEventListener('submit',e=>{
   e.preventDefault();
   try{
    SuiteHandoff.send({id:ticket.handoffId,service:service.value,site:site.value||null,symptom:symptom.value||null});
    location.assign('../radar-l2/?escenario=cola-linea-cero');
   }catch(error){status.textContent=error instanceof Error?error.message:'No se pudo enviar en esta sesión.';}
 });
 return form;
}
function drawQueue(){const q=$('queue');q.replaceChildren();$('count').textContent='· '+tickets.length;q.className=tickets.length?'queue-stack':'empty';if(!tickets.length){q.textContent='Ningún ticket guardado.';return;}for(const x of [...tickets].reverse()){const row=document.createElement('details');row.className='queue-card';row.dataset.kind=x.incomplete?'incomplete':'ready';const sum=document.createElement('summary');const id=document.createElement('span');id.className='mono';id.textContent=x.id;const badge=document.createElement('span');badge.className='queue-status';badge.dataset.kind=row.dataset.kind;badge.textContent=x.incomplete?'Incompleto'+(!x.site?' · Falta sede':''):'Guardado';sum.append(id,' · '+x.title+' ',badge);const p=document.createElement('p');p.textContent=x.route+(x.site?' · Sede: '+x.site:'')+'\n'+x.steps+(x.missing?'\nPendiente: '+x.missing:'');row.append(sum,p,handoffForm(x));q.append(row);}}
$('case').addEventListener('change',()=>{if(state==='review')log('Borrador anterior descartado al cambiar de caso.');renderCall();idle('Caso cargado. Genera un borrador para revisarlo.');});
$('notes').addEventListener('input',()=>{
 previewNotes();
 $('generate').disabled=!$('notes').value.trim();
 if(state==='review')idle('Las notas han cambiado. Genera un borrador nuevo antes de aprobar.');
});
$('example').addEventListener('click',()=>{$('notes').value=example;$('notes').dispatchEvent(new Event('input',{bubbles:true}));$('notes').focus();});
function setEvidence(c){
 $('notes-evidence').hidden=$('site-field').hidden=$('title-hint').hidden=$('route-hint').hidden=!notesDraft;
 $('site').value=c.site||'';
 $('evidence').replaceChildren();
 if(notesDraft) for(const entry of c.evidence.length?c.evidence:['No se han extraído datos con certeza. Revisa las notas originales.']){
   const li=document.createElement('li');li.textContent=entry;$('evidence').append(li);
 }
}
$('generate').addEventListener('click',()=>{if(state==='review')return;notesDraft=$('case').value==='notes';const text=$('notes').value.trim();if(notesDraft&&!text)return;const c=notesDraft?draftNotes(text):cases[$('case').value];setEvidence(c);resetAi(!notesDraft);for(const [id,value] of [['subject',c.title],['steps',c.steps],['missing',c.missing],['route',c.route]])$(id).value=value;$('ticket').hidden=false;$('fields').disabled=false;$('approve').checked=false;$('save').disabled=true;$('discard').disabled=false;state='review';stage('review','Pendiente de revisión');phase(1);notice(c.missing?'Por confirmar: '+c.missing:'Revisa los datos antes de guardar.','notice');log('Borrador generado. Todavía no se ha guardado ningún ticket de este caso.');$('subject').focus();});
$('approve').addEventListener('change',()=>{$('save').disabled=state!=='review'||!$('approve').checked;if(state==='review')stage($('approve').checked?'ready':'review',$('approve').checked?'Autorizado para guardar':'Pendiente de revisión');});
$('fields').addEventListener('input',e=>{if(e.target.id!=='approve'&&state==='review'){stage('changed','Modificado · revalidar');$('approve').checked=false;$('save').disabled=true;}});
$('ticket').addEventListener('submit',e=>{e.preventDefault();if(state!=='review'||!$('approve').checked)return;const title=$('subject').value.trim(),steps=$('steps').value.trim();if(!title||!steps){notice('Completa el título y el resumen antes de guardar.','notice');return;}const id='DEMO-'+String(tickets.length+1).padStart(3,'0');const site=notesDraft?$('site').value.trim():'';
const pending=$('missing').value.trim().split(' · ').filter(Boolean);
if(notesDraft){
 const siteIndex=pending.findIndex(x=>x.toLowerCase()==='sede');
 if(site&&siteIndex!==-1)pending.splice(siteIndex,1);
 if(!site&&siteIndex===-1)pending.unshift('Sede');
}
const missing=pending.join(' · ');
resetAi();state='saved';tickets.push({id,handoffId:crypto.randomUUID(),preset:$('case').value,title,steps,site,missing,incomplete:notesDraft&&Boolean(missing),route:$('route').value});$('save').disabled=true;$('fields').disabled=true;$('discard').disabled=true;drawQueue();stage('saved','Guardado en la cola');document.dispatchEvent(new CustomEvent('suite-feedback',{detail:'save'}));phase(2);notice(id+' guardado en la cola de pruebas.','notice ok');log('Aprobación registrada. Se ha guardado '+id+'.');if(matchMedia('(max-width: 720px)').matches)$('queue-title').focus();});
$('discard').addEventListener('click',()=>{if(state==='review'){idle('Borrador descartado. No se ha guardado ningún ticket de este caso.');log('Borrador descartado sin guardar.');}});
$('reset').addEventListener('click',()=>{tickets=[];$('case').value='vpn';$('notes').value='';$('log').replaceChildren();renderCall();drawQueue();idle('Todavía no hay borrador. Genera uno para empezar.');log('Demo iniciada. No hay conexión a sistemas reales.');});
renderCall();drawQueue();log('Demo iniciada. No hay conexión a sistemas reales.');
