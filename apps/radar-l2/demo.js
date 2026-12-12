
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
let records=[],results=[],audit=[],ran=false;
function el(tag,txt,cls){const o=document.createElement(tag);if(txt!=null)o.textContent=txt;if(cls)o.className=cls;return o;}
function load(){const key=$('scenario').value,s=db[key];records=s.rows.map((r,j)=>({id:(key==='vpn'?'VPN':'COR')+'-'+String(j+1).padStart(2,'0'),t:r[0],hour:s.base+String(r[0]).padStart(2,'0'),site:r[1],sig:r[2],body:r[3],related:r[4],service:s.service}));clearResults();}
function clearResults(){results=[];ran=false;render();}
function groupFor(mode,win,min){const by=new Map();for(const t of records){const key=mode==='simple'?t.service:[t.service,t.site,t.sig].join('|');if(!by.has(key))by.set(key,[]);by.get(key).push(t);}const found=[];for(const list of by.values()){let rest=[...list];while(rest.length>=min){const batch=rest.filter(t=>t.t-rest[0].t<=win);if(batch.length>=min){found.push({batch,mode,decision:null});rest=rest.slice(batch.length);}else rest=rest.slice(1);}}
return found;}
function analyze(){results=groupFor($('mode').value,Number($('window').value),Number($('min').value));ran=true;render();}
function compare(){
 const total=records.filter(t=>t.related).length;
 for (const m of ['context','simple']){
   const groups=ran?groupFor(m,Number($('window').value),Number($('min').value)):[];
   const ids=new Set(groups.flatMap(g=>g.batch.map(t=>t.id)));
   $(m+'Related').textContent=ran?records.filter(t=>t.related&&ids.has(t.id)).length+'/'+total:'—';
   $(m+'False').textContent=ran?String(records.filter(t=>!t.related&&ids.has(t.id)).length):'—';
   const row=document.querySelector('[data-method="'+m+'"]');
   const current=ran&&m===$('mode').value;
   row.classList.toggle('selected',current);
   const button=row.querySelector('button');button.disabled=!ran;button.setAttribute('aria-pressed',String(current));
 }
 $('compare-note').textContent=ran?'Ambos métodos usan los mismos tickets, ventana y umbral.':'Pulsa «Analizar tickets» para comparar ambos métodos.';
}

function render(){
compare();
const candidates=new Set(results.flatMap(g=>g.batch.map(t=>t.id)));
$('groupsCount').textContent=String(results.length);
$('coverage').textContent=records.filter(t=>t.related&&candidates.has(t.id)).length+'/'+records.filter(t=>t.related).length;
$('falseCount').textContent=String(records.filter(t=>!t.related&&candidates.has(t.id)).length);
const tickets=$('tickets');tickets.replaceChildren();
for(const t of records){const row=el('li',null,'ticket'),a=el('div',null,'mono'),b=el('div');a.append(el('small',t.hour),el('strong',t.id));b.append(el('span',t.body),el('small',t.site+' · '+t.sig));row.append(a,b);if(ran){const yes=candidates.has(t.id);row.append(el('span',yes?'En el grupo':'Fuera del grupo',yes?'tag':'tag out'));}tickets.append(row);}
$('status').textContent=!ran?'Pulsa «Analizar tickets» para ver propuestas.':!results.length?'No hay grupo con estos parámetros. Prueba una ventana mayor o baja el umbral.':results.length+' grupo'+(results.length===1?' sugerido.':'s sugeridos.')+' Ninguna decisión se envía fuera de la demo.';
const container=$('groups');container.replaceChildren();
for(const g of results){const t=g.batch[0],d=el('details',null,'group');d.open=true;
d.append(el('summary',g.mode==='simple'?t.service+' · coincidencia por servicio':t.service+' · '+t.sig),
el('p',g.mode==='simple'?'La regla solo comprueba el servicio y la ventana; no distingue causas.':'Coinciden servicio, sede ('+t.site+') y síntoma estructurado.'),
el('p',g.batch.map(x=>x.id).join(', ')+' · '+g.batch[0].hour+'–'+g.batch.at(-1).hour));
const keep=new Set(g.batch.map(x=>x.id));const excluded=records.filter(x=>!keep.has(x.id));
if(excluded.length)d.append(el('p','Fuera de este grupo: '+excluded.map(x=>x.id+' ('+((g.mode==='context'&&x.sig!==t.sig)?x.sig:'fuera de la ventana del grupo')+')').join('; ')));
if(g.decision)d.append(el('p',g.decision==='confirmado'?'Confirmado solo en la demo.':'Descartado; no se ha tomado ninguna acción.'));
else {const a=el('div',null,'actions');for(const [label,value] of [['Confirmar grupo','confirmado'],['Descartar grupo','descartado']]){const btn=el('button',label,value==='descartado'?'secondary':'');btn.type='button';btn.addEventListener('click',()=>{if(g.decision)return;g.decision=value;audit.push('Grupo '+value+': '+g.batch.map(x=>x.id).join(', ')+' ('+(g.mode==='context'?'contexto':'regla simple')+').');render();$('status').focus();});a.append(btn);}d.append(a);}container.append(d);}
$('audit').replaceChildren();for(const x of (audit.length?audit:['Todavía no hay decisiones.']))$('audit').append(el('li',x));
}
$('status').tabIndex=-1;
$('scenario').addEventListener('change',load);for(const id of ['mode','window','min'])$(id).addEventListener('change',clearResults);
$('analyze').addEventListener('click',analyze);
for(const button of document.querySelectorAll('[data-pick]'))button.addEventListener('click',()=>{
 if($('mode').value!==button.dataset.pick){$('mode').value=button.dataset.pick;analyze();}
 $('status').focus();
});
$('reset').addEventListener('click',()=>{audit=[];$('scenario').value='vpn';$('mode').value='context';$('window').value='10';$('min').value='3';load();});
load();
