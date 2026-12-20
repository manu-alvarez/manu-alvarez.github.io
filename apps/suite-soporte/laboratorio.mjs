// Cloud advice is optional. The executor changes only the synthetic case in memory.
import {cases,createResolution} from './resolution.mjs';
const $=s=>document.querySelector(s);
const h=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
const btn=(text,action,alt=false)=>{const e=h('button',text,alt?'alt':null);e.type='button';e.addEventListener('click',action);return e;};
function guideLink(id){const a=h('a','Ver ficha y fuente · '+id);a.href='../procedimientos/#'+encodeURIComponent(id);return a;}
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
initResolution();
