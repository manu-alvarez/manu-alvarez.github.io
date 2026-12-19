import {catalog} from './catalog.mjs';
import {correlate} from './correlate.mjs';

const $=s=>document.querySelector(s);
const h=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
const btn=(text,action,alt=false)=>{const e=h('button',text,alt?'alt':null);e.type='button';e.addEventListener('click',action);return e;};
const label={vpn:'VPN',print:'Impresión',north:'Sede Norte',center:'Sede Centro'};
const fixtures=[
  {id:'N1-01',at:0,service:'vpn',site:'north',symptom:'timeout',workstation:'PC-01',title:'VPN no conecta · código 809',notes:'El equipo navega. La VPN devuelve 809 justo después de un cambio del servicio registrado en el escenario.',guide:'VPN_809'},
  {id:'N1-02',at:3,service:'vpn',site:'north',symptom:'timeout',workstation:'PC-02',title:'Segundo aviso VPN · código 809',notes:'Otro equipo y una red distinta notifican 809. El control de la sede Centro conecta en el mismo intervalo.',guide:'VPN_809'},
  {id:'N1-03',at:4,service:'print',site:'center',symptom:'print',workstation:'PC-03',title:'No imprime en Administración',notes:'La prueba de control detecta un atasco en la impresora A. La impresora B está en otra sala.',guide:'PRINT_QUEUE'},
  {id:'N1-04',at:7,service:'print',site:'center',symptom:'print',workstation:'PC-04',title:'No imprime en Recepción',notes:'En la impresora B falla solo un PDF dañado. Otros archivos y la página de prueba se imprimen.',guide:'PRINT_QUEUE'}
].map(x=>({...x,created:x.at*60000,status:'open'}));
const approved=new Set(), decisions=new Map(), visibleAdvice=new Set();
const say=s=>{$('#status').textContent=s;};
const link=(text,url)=>{const a=h('a',text);a.href=url;return a;};
const showGuide=id=>{
  $('#query').value='';showKnowledge();
  const entry=document.getElementById(id);
  if(entry){entry.scrollIntoView({block:'start'});entry.focus({preventScroll:true});}
};
const guideLink=id=>{const a=link('Ver ficha y fuente · '+id,'#'+id);a.addEventListener('click',()=>showGuide(id));return a;};
const matching=(a,b)=>a.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().includes(b);
function showKnowledge(){
  const q=$('#query').value.trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const rows=catalog.filter(k=>matching([k.id,k.title,k.tags,k.text,...k.codes].join(' '),q));
  $('#kb-status').textContent=rows.length+(rows.length===1?' procedimiento':' procedimientos');
  $('#knowledge').replaceChildren(...rows.map(k=>{
    const card=h('article',null,'card');card.id=k.id;card.tabIndex=-1;
    const source=link(k.source.title,k.source.url.startsWith('/')?'./procedimientos.txt':k.source.url);
    card.append(h('h3',k.title),h('p',k.text),source,h('small',' · ficha v'+k.source.version));return card;
  }));
}
function groupId(p){return p.ticketIds.join('/');}
function render(){
  const tickets=fixtures.filter(t=>approved.has(t.id));
  $('#count').textContent=tickets.length;
  $('#cases').replaceChildren(...fixtures.map(t=>{
    const card=h('article',null,'card');
    card.append(h('h3',t.title),h('p',label[t.site]+' · '+t.workstation),h('p',t.notes));
    const actions=h('div',null,'actions'), advice=h('p');advice.setAttribute('aria-live','polite');
    actions.append(btn('Consultar N1',()=>{visibleAdvice.add(t.id);advice.replaceChildren('Reglas · ',guideLink(t.guide));},true));
    if(visibleAdvice.has(t.id))advice.replaceChildren('Reglas · ',guideLink(t.guide));
    if(approved.has(t.id))actions.append(h('span','Aprobado','pill'));
    else actions.append(btn('Aprobar '+t.id,()=>{approved.add(t.id);render();say(t.id+' aprobado e incorporado a Radar.');document.querySelector('#cases button:not(.alt), #radar').focus();}));
    card.append(actions,advice);return card;
  }));
  const patterns=correlate(tickets,420000).filter(p=>!decisions.has(groupId(p)));
  $('#patterns').replaceChildren(...(patterns.length?patterns.map(p=>{
    const card=h('article',null,'card'), advice=h('p');advice.setAttribute('aria-live','polite');
    const why=h('select');const cap=h('label','Motivo de la decisión');
    for(const [key,name] of [['','Elige la evidencia'],['change','Fallo reproducido; coincide con un cambio del servicio'],['separate','Las comprobaciones muestran causas independientes']]){
      const opt=h('option',name);opt.value=key;why.append(opt);
    }
    cap.append(why);
    const actions=h('div',null,'actions');
    for(const [outcome,title] of [['confirmed','Confirmar incidente'],['dismissed','Descartar patrón']])actions.append(btn(title,()=>{
      if(!why.value){say('Elige el motivo antes de registrar la decisión.');why.focus();return;}
      decisions.set(groupId(p),{p,outcome,reason:why.selectedOptions[0].textContent});
      const agrees=p.service==='vpn'?outcome==='confirmed'&&why.value==='change':outcome==='dismissed'&&why.value==='separate';
      render();say(agrees?'Decisión registrada: coincide con la evidencia del caso.':'Decisión registrada: revisa las notas de los tickets; la evidencia no respalda esa conclusión.');
      $('#status').tabIndex=-1;$('#status').focus();
    },outcome==='dismissed'));
    card.append(h('h3',label[p.service]+' · '+label[p.site]),h('p',p.ticketIds.join(', ')+' · '+p.stations+' puestos · '+p.elapsedMinutes+' min'),
      btn('Consultar L2',()=>advice.replaceChildren('Reglas · ',guideLink('L2_SCOPE')),true),advice,cap,actions);return card;
  }):[h('p','Sin patrones pendientes. Aprueba dos avisos relacionados para empezar.')]));
  $('#decisions').replaceChildren(...(decisions.size?[...decisions.values()].map(({p,outcome,reason})=>{
    const card=h('article',null,'card');card.append(h('strong',label[p.service]+' · '+(outcome==='confirmed'?'Confirmado':'Descartado')),h('p',reason));return card;
  }):[h('p','Todavía no hay decisiones.')]));
  $('#tickets').replaceChildren(...(tickets.length?tickets.map(t=>{
    const history=[...decisions.values()].find(d=>d.p.ticketIds.includes(t.id));
    const card=h('details',null,'card');card.append(h('summary',t.id+' · '+t.title),h('p','Aprobación humana registrada · minuto '+t.at),h('p',t.notes));
    if(history)card.append(h('p','Radar · '+(history.outcome==='confirmed'?'confirmado':'descartado')+' · '+history.reason));
    return card;
  }):[h('p','Todavía no hay tickets aprobados.')]));
}
$('#query').addEventListener('input',showKnowledge);
$('#restart').addEventListener('click',()=>{approved.clear();decisions.clear();visibleAdvice.clear();$('#query').value='';showKnowledge();render();say('Simulación reiniciada.');});
$('#radar').tabIndex=-1;
showKnowledge();render();

// No API or operating-system tools: this executor only changes the synthetic case in memory.
import {cases,createResolution} from './resolution.mjs';
const cloudURL='https://suite-soporte-resolucion.manuelalvarezdianez.workers.dev/v1/resolution';
let run, cloudController;
const cloudButton=$('#resolver-cloud'), cloudStatus=$('#resolver-cloud-status');
cloudButton.addEventListener('click',async()=>{
  cloudController?.abort();
  const controller=cloudController=new AbortController();
  const timer=setTimeout(()=>controller.abort(),10000);
  cloudButton.disabled=true;
  cloudStatus.textContent='Consultando el caso ficticio…';
  let message='IA no disponible. El laboratorio sigue funcionando con sus reglas.';
  try {
    const url=cloudURL+'?case='+encodeURIComponent(run.snapshot().id);
    const res=await fetch(url,{signal:controller.signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
    if(res.ok) {
      const data=await res.json();
      const provider=data.source==='openrouter'&&data.model==='nvidia/nemotron-3.5-super-vl:free'?'OpenRouter Free':
        data.source==='cloudflare'&&data.model==='@cf/meta/llama-3.3-70b-instruct-fp8-fast'?'Cloudflare Workers AI':null;
      if(provider&&['apply','observe'].includes(data.planId)) {
        const advice=data.planId==='observe'?'recopilar más evidencias antes de aplicar cambios.':'probar el cambio dirigido y reversible del laboratorio.';
        message=provider+(data.cached===true?' (recomendación guardada)':'')+': '+advice;
      }
    }
  } catch { /* The simulator remains ready. */ }
  finally {
    clearTimeout(timer);
    if(cloudController===controller){cloudButton.disabled=false;cloudStatus.textContent=message;}
  }
});
function initResolution(){
  cloudController?.abort();cloudController=undefined;cloudButton.disabled=false;cloudStatus.textContent='';
  run=createResolution($('#resolver-case').value,{failCheck:$('#resolver-fail').checked});
  drawResolution();
}
function drawResolution(){
  const view=run.snapshot();
  $('#resolver-title').textContent=view.title;
  $('#resolver-symptom').textContent=view.symptom;
  const log=$('#resolver-log');
  log.replaceChildren(...view.events.map(({action,text})=>{
    const row=h('li');row.append(h('strong',action+': '),document.createTextNode(text));return row;
  }));
  const outcome={ready:'Listo para diagnosticar',awaiting_approval:'Pendiente de aprobación',awaiting_verification:'Pendiente de verificación',
    closure_available:'Verificado · listo para cerrar',resolved:'Caso resuelto',escalated:'Escalado · cambio revertido'};
  $('#resolver-outcome').textContent=outcome[view.state];
  const actions=$('#resolver-actions');
  const next={ready:['Diagnosticar caso',()=>run.diagnose()],awaiting_approval:['Aprobar cambio simulado',()=>run.execute({approved:true})],
    awaiting_verification:['Verificar servicio',()=>run.verify()],closure_available:['Cerrar caso verificado',()=>run.close()]};
  const action=next[view.state];
  actions.replaceChildren();
  if(action)actions.append(btn(action[0],()=>{action[1]();drawResolution();$('#resolver-outcome').focus();}));
  if(view.events.length)actions.append(guideLink(view.source));
}
for(const opt of $('#resolver-case').options)if(!cases.includes(opt.value))throw new Error('Caso de laboratorio inválido.');
$('#resolver-case').addEventListener('change',initResolution);
$('#resolver-fail').addEventListener('change',initResolution);
$('#resolver-reset').addEventListener('click',initResolution);
$('#restart').addEventListener('click',()=>{$('#resolver-case').value='vpn';$('#resolver-fail').checked=false;initResolution();});
initResolution();
