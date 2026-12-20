
'use strict';
const $=id=>document.getElementById(id);
const db={
vpn:{base:'09:',service:'VPN',rows:[
 [0,'Norte','Tiempo de espera del túnel','VPN no abre; Internet funciona',true],
 [2,'Norte','Tiempo de espera del túnel','El cliente VPN queda esperando; navegación normal',true],
 [4,'Norte','Tiempo de espera del túnel','Se agota el tiempo al conectar, pero abre las webs',true],
 [5,'Norte','Credenciales caducadas','La VPN pide cambiar la contraseña',false],
 [7,'Norte','Tiempo de espera del túnel','No se establece el túnel; hay Internet',true],
 [8,'Norte','Wi-Fi sin conectividad','Tampoco puede navegar; Wi-Fi desconectado',false]
]},
mail:{base:'11:',service:'Correo',rows:[
 [0,'Centro','Timeout de sincronización','Outlook deja de sincronizar; webmail bien',true],
 [1,'Centro','Timeout de sincronización','El cliente queda esperando, pero el navegador abre el correo',true],
 [4,'Centro','Buzón lleno','No admite mensajes por falta de espacio',false],
 [5,'Centro','Timeout de sincronización','Correo nuevo solo visible en webmail',true],
 [7,'Centro','Timeout de sincronización','Sincronización parada en el cliente',true],
 [8,'Centro','Acceso delegado sin permiso','No se abre un buzón compartido',false]
]}};
let records=[],results=[],audit=[],comparison={},decisions=new Map();
function el(tag,txt,cls){const o=document.createElement(tag);if(txt!=null)o.textContent=txt;if(cls)o.className=cls;return o;}
function load(){
 const key=$('scenario').value;
 const handoff=key==='handoff';
 $('handoff-panel').hidden=!handoff;
 if(handoff){
   const received=SuiteHandoff.read(),v=SuiteHandoff.catalog;
   $('handoff-status').textContent=received.length?received.length+' tickets de Línea Cero en esta pestaña.':'Aún no has enviado tickets aprobados desde Línea Cero.';
   $('empty-handoff').disabled=!received.length;
   records=[
     {id:'BASE-01',t:1,hour:'09:01',site:'Norte',sig:v.symptom.timeout,service:'VPN',body:'Caso de prueba · VPN en Norte'},
     {id:'BASE-02',t:2,hour:'09:02',site:'Norte',sig:v.symptom.timeout,service:'VPN',body:'Caso de prueba · VPN en Norte'},
     {id:'BASE-03',t:3,hour:'09:03',site:'Sur',sig:v.symptom.timeout,service:'VPN',body:'Caso de prueba · VPN en Sur'},
     ...received.map((t,i)=>({id:'LC-'+String(i+1).padStart(2,'0'),t:4+i,hour:'09:'+String(4+i).padStart(2,'0'),
      site:t.site?v.site[t.site]:null,sig:t.symptom?v.symptom[t.symptom]:null,service:v.service[t.service],body:'Desde Línea Cero'}))
   ];
   analyze();return;
 }
 const s=db[key];records=s.rows.map((r,j)=>({id:(key==='vpn'?'VPN':'COR')+'-'+String(j+1).padStart(2,'0'),t:r[0],hour:s.base+String(r[0]).padStart(2,'0'),site:r[1],sig:r[2],body:r[3],related:r[4],service:s.service}));analyze();}
function keyFor(t,mode){return JSON.stringify(mode==='simple'?[t.service]:[t.service,t.site,t.sig]);}
function evaluate(t,anchor,mode,win){
 if(t.service!==anchor.service)return 'servicio distinto';
 if(mode==='context'&&(!t.site||!anchor.site))return 'falta sede';
 if(mode==='context'&&(!t.sig||!anchor.sig))return 'falta síntoma';
 if(mode==='context'&&t.site!==anchor.site)return 'sede distinta ('+t.site+' frente a '+anchor.site+')';
 if(mode==='context'&&t.sig!==anchor.sig)return 'síntoma distinto ('+t.sig+')';
 if(t.t<anchor.t||t.t-anchor.t>win)return 'fuera de ventana desde '+anchor.hour;
 return null;
}
function groupFor(mode,win,min){
 const by=new Map();
 for(const t of records){const key=keyFor(t,mode);if(!by.has(key))by.set(key,[]);by.get(key).push(t);}
 const found=[];
 for(const list of by.values()){
   let rest=[...list].sort((a,b)=>a.t-b.t||a.id.localeCompare(b.id));
   while(rest.length>=min){
     const batch=rest.filter(t=>!evaluate(t,rest[0],mode,win));
     if(batch.length>=min){
       const decisionKey=JSON.stringify([$('scenario').value,mode,win,min,batch.map(t=>t.id)]);
       found.push({batch,mode,decisionKey,decision:decisions.get(decisionKey)||null});
       rest=rest.slice(batch.length);
     }else rest=rest.slice(1);
   }
 }
 return found;
}
function analyze(){
 const win=Number($('window').value),min=Number($('min').value);
 comparison={context:groupFor('context',win,min),simple:groupFor('simple',win,min)};
 results=comparison[$('mode').value];render();
}
function reason(t,g){
 if($('mode').value==='context'&&!t.site)return 'Excluido: falta sede';
 if($('mode').value==='context'&&!t.sig)return 'Excluido: falta síntoma';
 if(g.batch.includes(t))return g.mode==='context'?'Incluido: mismo servicio, sede y síntoma en ventana':'Incluido: mismo servicio en ventana';
 const why=evaluate(t,g.batch[0],g.mode,Number($('window').value));
 return why?'Excluido: '+why:'Fuera de este grupo: asignado a otra ventana de análisis';
}
function compare(){
 const total=records.filter(t=>t.related).length;
 const measured=$('scenario').value!=='handoff';const tally={};
 for (const m of ['context','simple']){
   const groups=comparison[m];
   const ids=new Set(groups.flatMap(g=>g.batch.map(t=>t.id)));
   const hits=records.filter(t=>t.related&&ids.has(t.id)).length;
   const falsePos=records.filter(t=>!t.related&&ids.has(t.id)).length;
   tally[m]={hits,falsePos};
   $(m+'Related').textContent=measured?hits+'/'+total:'N/D';
   $(m+'False').textContent=measured?String(falsePos):'N/D';
   const row=document.querySelector('[data-method="'+m+'"]');
   const bar=row.querySelector('.measure');bar.hidden=!measured;
   bar.style.setProperty('--coverage',total?100*hits/total+'%':'0%');
   const cell=$(m+'False').parentElement;cell.classList.add('false-cell');cell.dataset.false=measured?(falsePos?'positive':'zero'):'unknown';
   const current=m===$('mode').value;
   row.classList.toggle('selected',current);
   const button=row.querySelector('button');button.disabled=false;button.setAttribute('aria-pressed',String(current));
 }
 $('compare-note').textContent='Ambos métodos usan los mismos tickets, ventana y umbral.';
 const delta=tally.simple.falsePos-tally.context.falsePos,gap=tally.simple.hits-tally.context.hits;
 const diff=delta>0?delta+(delta===1?' falso positivo menos':' falsos positivos menos')+' con contexto':delta<0?'Más falsos positivos con contexto':'Mismos falsos positivos';
 const coverage=gap>0?' · '+gap+(gap===1?' relacionado menos':' relacionados menos')+' con contexto':gap<0?' · Más relacionados con contexto':' · Misma cobertura';
 $('comparison-insight').textContent=measured?diff+coverage+'.':'Cola recibida sin etiquetas de referencia. No se calcula precisión ni cobertura.';
}

function renderScale(candidates){
 const scale=$('time-scale');
 scale.replaceChildren();
 const win=Number($('window').value);
 const first=results.reduce((a,g)=>!a||g.batch[0].t<a.t?g.batch[0]:a,null);
 const start=Math.min(...records.map(t=>t.t)),end=Math.max(...records.map(t=>t.t),first?first.t+win:start+win,start+1);
 const pos=x=>100*(x-start)/(end-start)+'%';
 $('window-caption').textContent='Ventana activa · '+win+' min · Umbral '+$('min').value+(first?' · Desde '+first.hour+' (primer grupo)':' · Sin grupo');
 const track=el('div',null,'time-track');
 if(first){
  const band=el('span',null,'time-band');band.style.left=pos(first.t);band.style.width=100*win/(end-start)+'%';track.append(band);
 }
 for(const ticket of records){
  const dot=el('span',null,'time-dot');dot.style.left=pos(ticket.t);dot.dataset.match=candidates.has(ticket.id)?'included':'excluded';track.append(dot);
 }
 const labels=el('div',null,'time-labels');
 labels.append(el('span',records[0]?.hour||'Inicio'),el('span','+'+(end-start)+' min'));
 scale.append(track,labels);
}
function render(){
compare();
const candidates=new Set(results.flatMap(g=>g.batch.map(t=>t.id)));
$('groupsCount').textContent=String(results.length);
$('coverage').textContent=$('scenario').value==='handoff'?'N/D':records.filter(t=>t.related&&candidates.has(t.id)).length+'/'+records.filter(t=>t.related).length;
$('falseCount').textContent=$('scenario').value==='handoff'?'N/D':String(records.filter(t=>!t.related&&candidates.has(t.id)).length);
const tickets=$('tickets');tickets.replaceChildren();
renderScale(candidates);
for(const t of records){const row=el('li',null,'ticket'),a=el('div',null,'mono'),b=el('div');a.append(el('small',t.hour),el('strong',t.id));b.append(el('span',t.body),el('small',(t.site||'Sede por confirmar')+' · '+(t.sig||'Síntoma por confirmar')));const matched=results.find(g=>g.batch.includes(t));
const reference=matched||results.find(g=>keyFor(t,g.mode)===keyFor(g.batch[0],g.mode))||results[0];
row.dataset.match=matched?'included':'excluded';
b.append(el('small',reference?reason(t,reference):$('mode').value==='context'&&!t.site?'Excluido: falta sede':$('mode').value==='context'&&!t.sig?'Excluido: falta síntoma':'Sin grupo: no se alcanza el umbral en la ventana.','reason-line'));
row.append(a,b,el('span',matched?'En el grupo':'Fuera del grupo',matched?'tag':'tag out'));tickets.append(row);}
$('status').textContent=!results.length?'No hay grupo con estos parámetros. Prueba una ventana mayor o baja el umbral.':results.length+' grupo'+(results.length===1?' sugerido.':'s sugeridos.')+' Ninguna decisión se envía fuera de la demo.';
const container=$('groups');container.replaceChildren();
for(const g of results){const t=g.batch[0],d=el('details',null,'group');d.open=true;
d.append(el('summary',g.mode==='simple'?t.service+' · coincidencia por servicio':t.service+' · '+t.sig),
el('p',g.mode==='simple'?'La regla solo comprueba el servicio y la ventana; no distingue causas.':'Coinciden servicio, sede ('+t.site+') y síntoma estructurado.'),
el('p',g.batch.map(x=>x.id).join(', ')+' · '+g.batch[0].hour+'–'+g.batch.at(-1).hour));
const detail=el('ul',null,'log');
for(const ticket of records)detail.append(el('li',ticket.id+' · '+reason(ticket,g)));
d.append(detail);
if(g.decision){
 const {value,reason:reasonLabel}=g.decision;
 d.append(el('p',value==='confirmado'?'Confirmado solo en la demo.':'Descartado · Motivo: '+reasonLabel+'.'));
 if(value==='confirmado'&&g.mode==='context'&&g.batch.every(x=>x.service==='VPN'&&x.site==='Norte'&&x.sig===SuiteHandoff.catalog.symptom.timeout)){
   const fromN1=$('scenario').value==='handoff';
   const hasN1=g.batch.some(x=>x.id.startsWith('LC-'));
   if(!fromN1||hasN1){
     const forward=el('button','Enviar a Resolución'), note=el('p',null,'sub');
     forward.type='button';note.setAttribute('role','status');
     forward.addEventListener('click',()=>{
       try{
         SuiteHandoff.sendResolution({caseId:'vpn',lane:fromN1?'linea-cero':'radar-demo',count:g.batch.length});
         location.assign('/apps/suite-soporte/resolucion/?desde=radar');
       }catch{note.textContent='No se pudo transferir el caso en esta pestaña. Abre Resolución y elige VPN.';}
     });
     d.append(forward,note);
   }
 }
}else{
 const choices={site:'Sede distinta',symptom:'Síntoma distinto',time:'Fuera de la ventana',evidence:'Datos insuficientes',other:'Otro motivo'};
 const select=el('select');select.id='discard-'+t.id;select.setAttribute('aria-describedby',select.id+'-hint');
 const blank=el('option','Selecciona un motivo');blank.value='';select.append(blank);
 for(const [code,label] of Object.entries(choices)){const opt=el('option',label);opt.value=code;select.append(opt);}
 const label=el('label','Motivo del descarte');label.htmlFor=select.id;
 const hint=el('p','Solo necesario si descartas el grupo.','sub');hint.id=select.id+'-hint';hint.setAttribute('role','status');
 select.addEventListener('change',()=>{select.removeAttribute('aria-invalid');hint.textContent='Solo necesario si descartas el grupo.';});
 const a=el('div',null,'actions');
 for(const [text,value] of [['Confirmar grupo','confirmado'],['Descartar grupo','descartado']]){
   const btn=el('button',text,value==='descartado'?'secondary':'');btn.type='button';
   btn.addEventListener('click',()=>{
     if(g.decision)return;
     const reasonLabel=value==='descartado'&&Object.hasOwn(choices,select.value)?choices[select.value]:null;
     if(value==='descartado'&&!reasonLabel){
       hint.textContent='Selecciona un motivo antes de descartar.';select.setAttribute('aria-invalid','true');select.focus();return;
     }
     g.decision={value,reason:reasonLabel};decisions.set(g.decisionKey,g.decision);
     const time=new Intl.DateTimeFormat('es-ES',{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date());
     audit.push({time,value,detail:'Grupo '+value+': '+g.batch.map(x=>x.id).join(', ')+' ('+(g.mode==='context'?'contexto':'regla simple')+').'+(reasonLabel?' Motivo: '+reasonLabel+'.':'')});
     document.dispatchEvent(new CustomEvent('suite-feedback',{detail:'decision'}));
     render();$('status').focus();
   });
   a.append(btn);
 }
 d.append(label,select,hint,a);
}
container.append(d);}
$('audit').replaceChildren();
if(!audit.length)$('audit').append(el('li','Todavía no hay decisiones.'));
for(const x of audit){
 const item=el('li',null,'audit-entry'),clock=el('time',x.time),badge=el('span',x.value==='confirmado'?'Confirmado':'Descartado','audit-badge');
 clock.dateTime=x.time;badge.dataset.kind=x.value;
 item.append(clock,badge,el('span',x.detail));$('audit').append(item);
}
}
$('empty-handoff').addEventListener('click',()=>{
 try{SuiteHandoff.clear();document.dispatchEvent(new Event('suite-handoff-changed'));for(const key of decisions.keys())if(JSON.parse(key)[0]==='handoff')decisions.delete(key);load();}
 catch{$('handoff-status').textContent='No se pudo vaciar la cola de esta sesión.';}
});
$('status').tabIndex=-1;
$('scenario').addEventListener('change',load);for(const id of ['mode','window','min'])$(id).addEventListener('change',analyze);
$('analyze').addEventListener('click',analyze);
for(const button of document.querySelectorAll('[data-pick]'))button.addEventListener('click',()=>{
 if($('mode').value!==button.dataset.pick){$('mode').value=button.dataset.pick;analyze();}
 $('status').focus();
});
$('reset').addEventListener('click',()=>{audit=[];decisions.clear();$('scenario').value='vpn';$('mode').value='context';$('window').value='10';$('min').value='3';load();});
if(new URLSearchParams(location.search).get('escenario')==='cola-linea-cero')$('scenario').value='handoff';
load();
