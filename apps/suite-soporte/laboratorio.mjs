import {cases,createResolution} from './resolution.mjs?v=agent-1';
import {bindPersonalAvailability,personalPlan} from '/apps/suite-support/personal-ai.mjs?v=1';
const $=s=>document.querySelector(s);
const h=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
const btn=(text,action)=>{const e=h('button',text);e.type='button';e.addEventListener('click',action);return e;};
const cloudURL='https://suite-soporte-resolucion.manuelalvarezdianez.workers.dev/v1/resolution';
const cloudButton=$('#resolver-cloud'), cloudStatus=$('#resolver-cloud-status'), select=$('#resolver-case');
const personalButton=$('#resolver-personal');
const personalToken=bindPersonalAvailability(personalButton);
const personalLabel=$('#resolver-personal-label');
new MutationObserver(()=>{personalLabel.hidden=personalButton.hidden}).observe(personalButton,{attributes:true,attributeFilter:['hidden']});
personalLabel.hidden=personalButton.hidden;
let run,cloudController;
const transferred=new URLSearchParams(location.search).get('desde')==='radar'?window.SuiteHandoff?.readResolution():null;
if(transferred)select.value=transferred.caseId;
function transferLabel(){
  const show=transferred&&select.value===transferred.caseId;
  const p=$('#radar-context');p.hidden=!show;
  if(show)p.textContent=transferred.lane==='linea-cero'
    ?'Recibido de Radar L2: grupo VPN confirmado con '+transferred.count+' avisos de prueba, incluido triaje de Línea Cero.'
    :'Recibido de Radar L2: grupo VPN confirmado con '+transferred.count+' avisos del ejemplo.';
}
function providerName(data){
  if(data?.source==='openrouter'&&data.model==='nvidia/nemotron-3.5-super-vl:free')return 'OpenRouter Free';
  if(data?.source==='cloudflare'&&data.model==='@cf/meta/llama-3.3-70b-instruct-fp8-fast')return 'Cloudflare Workers AI';
  return null;
}
async function analyzeCase(personal=false){
  if(cloudController||run.snapshot().state!=='ready')return;
  const active=run,controller=cloudController=new AbortController();
  const timer=setTimeout(()=>controller.abort(),personal?80000:10000);
  cloudButton.disabled=personalButton.disabled=true;cloudStatus.textContent=personal?'DeepSeek personal analiza exclusivamente el ejemplo ficticio…':'El agente está analizando el caso ficticio…';
  let plan='apply',source='Reglas del laboratorio',message=personal?'DeepSeek personal no disponible. El plan visible procede de reglas del laboratorio; no se usa otra IA.':'IA no disponible. El plan visible procede de reglas del laboratorio.';
  try {
    if(personal){
      const token=personalToken();
      if(!token)throw Error('Sesión personal no disponible');
      const data=await personalPlan(active.snapshot().id,token,fetch,controller.signal);
      source='DeepSeek V4.1 Flash 1214 · personal';plan=data.planId;
      message='Analizado por '+source+'. '+(plan==='observe'?'El agente pide más evidencia y no propone cambios.':'El agente propone un cambio reversible para tu revisión.');
    }else{
    const url=cloudURL+'?case='+encodeURIComponent(active.snapshot().id);
    const res=await fetch(url,{signal:controller.signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
    if(res.ok){
      const data=await res.json(),provider=providerName(data);
      if(provider&&['apply','observe'].includes(data.planId)){
        source=provider;plan=data.planId;
        message='Analizado por '+source+(data.cached===true?' · resultado guardado':'')+'. '+(plan==='observe'?'El agente pide más evidencia y no propone cambios.':'El agente propone un cambio reversible para tu revisión.');
      }
    }
    }
  } catch { /* Offline path stays explicit. */ }
  finally {
    clearTimeout(timer);
    if(cloudController===controller&&run===active){
      cloudController=undefined;
      active.diagnose({plan,source});
      cloudStatus.textContent=message;
      drawResolution();$('#resolver-outcome').focus();
    }
  }
}
cloudButton.addEventListener('click',()=>analyzeCase(false));
personalButton.addEventListener('click',()=>analyzeCase(true));
function initResolution(){
  cloudController?.abort();cloudController=undefined;
  cloudStatus.textContent='Esperando a que inicies el análisis.';
  run=createResolution(select.value,{failCheck:$('#resolver-fail').checked});
  transferLabel();drawResolution();
}
function drawResolution(){
  const v=run.snapshot();
  $('#resolver-title').textContent=v.title;$('#resolver-symptom').textContent=v.symptom;
  const outcome={ready:'Listo para analizar',needs_evidence:'En espera de evidencias',awaiting_approval:'Pendiente de aprobación',awaiting_verification:'Pendiente de verificación',
    closure_available:'Verificado · listo para cerrar',resolved:'Caso resuelto',escalated:v.events.some(e=>e.action==='Verificación fallida y reversión')?'Escalado · cambio revertido':'Escalado · sin cambios'};
  $('#resolver-outcome').textContent=outcome[v.state];
  const step=v.state==='ready'||v.state==='needs_evidence'?0:v.state==='awaiting_approval'?1:2;
  [...$('#resolver-flow').children].forEach((li,i)=>{
    li.classList.toggle('current',i===step);
    if(i===step)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current');
  });
  const log=$('#resolver-log');log.replaceChildren(...v.events.map(({action,text})=>{
    const row=h('li');row.append(h('strong',action+': '),document.createTextNode(text));return row;
  }));
  cloudButton.disabled=personalButton.disabled=v.state!=='ready'||Boolean(cloudController);
  const actions=$('#resolver-actions');actions.replaceChildren();
  const next={needs_evidence:['Escalar sin cambios',()=>run.escalateWithoutChange()],awaiting_approval:['Aprobar cambio simulado',()=>run.execute({approved:true})],
    awaiting_verification:['Verificar servicio',()=>run.verify()],closure_available:['Cerrar caso verificado',()=>run.close()]};
  const action=next[v.state];
  if(action)actions.append(btn(action[0],()=>{
    action[1]();drawResolution();$('#resolver-outcome').focus();
    const state=run.snapshot().state;
    if(state==='resolved'||state==='escalated')document.dispatchEvent(new CustomEvent('suite-feedback',{detail:state==='resolved'?'save':'decision'}));
  }));
  if(v.events.length){const a=h('a','Ver ficha y fuente · '+v.source);a.href='../procedimientos/#'+encodeURIComponent(v.source);actions.append(a);}
}
for(const opt of select.options)if(!cases.includes(opt.value))throw new Error('Caso de laboratorio inválido.');
select.addEventListener('change',initResolution);
$('#resolver-fail').addEventListener('change',initResolution);
$('#resolver-reset').addEventListener('click',initResolution);
initResolution();
