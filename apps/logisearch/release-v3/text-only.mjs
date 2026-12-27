import {gateway} from './logisearch-gateway-client.js?verified=20261224-textonly';
import {generatePersonalText,readPersonalSession,PERSONAL_SESSION_KEY} from './personal-text.mjs?v=20261227';
const modes=Object.freeze({
 concept:'Explica el concepto de forma general, atemporal y pedagógica. Si pide verificación de hechos actuales, dilo y no inventes.',
 draft:'Redacta un borrador editable, marca datos desconocidos con [POR COMPLETAR] y no inventes hechos, empresas, citas ni cifras.',
 organize:'Ordena ideas o plantea un procedimiento orientativo. No presentes recomendaciones como normas obligatorias ni datos reales.'
});
const form=document.querySelector('#text-form'),input=document.querySelector('#prompt'),count=document.querySelector('#count'),operation=document.querySelector('#operation'),submit=document.querySelector('#submit'),status=document.querySelector('#status'),answer=document.querySelector('#answer'),result=document.querySelector('#result');
const personalFields=document.querySelector('#personal-fields'),provider=document.querySelector('#text-provider'),notice=document.querySelector('#provider-notice'),source=document.querySelector('#answer-source');
function syncProvider(){
 const paired=Boolean(readPersonalSession()),selected=provider.value==='personal';
 // Una sesión retirada no cambia una elección personal por la pública sin consentimiento.
 personalFields.hidden=!paired&&!selected;
 notice.textContent=selected
  ? (paired?'Al generar, tu texto se enviará a DeepSeek 1214 con tu cuota personal Free, sin búsqueda web. No se cambiará de proveedor automáticamente. Evita información personal, empresarial sensible o confidencial.':'Sesión de IA personal no disponible. Actívala de nuevo o selecciona IA estándar.')
  :'Tu texto se enviará al proveedor de IA tras la verificación. Evita información personal, empresarial sensible o confidencial.';
}
provider.addEventListener('change',syncProvider);
window.addEventListener('storage',e=>{if(!e.key||e.key===PERSONAL_SESSION_KEY)syncProvider();});
window.addEventListener('focus',syncProvider);
syncProvider();
input.addEventListener('input',()=>{count.textContent=input.value.length+' / 2500'});
form.addEventListener('submit',async e=>{
 e.preventDefault();const text=input.value.trim(),mode=modes[operation.value];
 if(!text||!mode||text.length>2500||submit.disabled)return;
 const usePersonal=provider.value==='personal';
 submit.disabled=true;answer.hidden=true;result.textContent='';status.dataset.error='false';status.textContent=usePersonal?'Comprobando la sesión de IA personal…':'Comprobando disponibilidad y preparando tu solicitud…';
 try{
  const system='Modo de asistencia textual logística SIN WEB. No tienes acceso a fuentes ni información actual. No verifiques hechos, no inventes enlaces, citas, precios, tarifas, rutas, posiciones, plazos, legislación ni cifras actuales. Si el usuario solicita esos datos o asesoramiento normativo, indica que necesita Consulta Experto con fuentes disponibles. No realices acciones externas; el resultado es un texto orientativo. No incluyas fuentes. Responde en castellano. '+mode;
  const response=usePersonal?await generatePersonalText(system,text):await gateway('generate',{prompt:system+'\n\nSolicitud del usuario:\n'+text});
  if(typeof response?.text!=='string'||!response.text.trim())throw Error('El proveedor no devolvió texto. Inténtalo más tarde.');
  result.textContent=response.text.trim();source.textContent=usePersonal?'DeepSeek 1214 · IA personal Free · sin fuentes web · contenido orientativo, no verificado':'Sin fuentes web · contenido orientativo, no verificado';answer.hidden=false;status.textContent='Texto generado. Revísalo antes de utilizarlo.';
 }catch(error){status.dataset.error='true';status.textContent=typeof error?.message==='string'?error.message.slice(0,320):'No se pudo generar el texto. No existe una respuesta alternativa automática.';}
 finally{submit.disabled=false;}
});
