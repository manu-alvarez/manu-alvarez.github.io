import {gateway} from './logisearch-gateway-client.js?verified=20261231-focus7';
const modes=Object.freeze({
 concept:'Explica el concepto de forma general, atemporal y pedagógica. Si pide verificación de hechos actuales, dilo y no inventes.',
 draft:'Redacta un borrador editable, marca datos desconocidos con [POR COMPLETAR] y no inventes hechos, empresas, citas ni cifras.',
 organize:'Ordena ideas o plantea un procedimiento orientativo. No presentes recomendaciones como normas obligatorias ni datos reales.'
});
const form=document.querySelector('#text-form'),input=document.querySelector('#prompt'),count=document.querySelector('#count'),operation=document.querySelector('#operation'),submit=document.querySelector('#submit'),status=document.querySelector('#status'),answer=document.querySelector('#answer'),result=document.querySelector('#result'),consent=document.querySelector('#text-consent'),source=document.querySelector('#answer-source');
let busy=false;
function refresh(){count.textContent=input.value.length+' / 2500';submit.disabled=busy||!consent.checked||!input.value.trim();}
input.addEventListener('input',()=>{consent.checked=false;refresh()});operation.addEventListener('change',()=>{consent.checked=false;refresh()});consent.addEventListener('change',refresh);refresh();
form.addEventListener('submit',async e=>{
 e.preventDefault();const text=input.value.trim(),mode=modes[operation.value];
 if(!text||!mode||!consent.checked||new TextEncoder().encode(text).length>2500||busy)return;
 busy=true;refresh();answer.hidden=true;result.textContent='';status.dataset.error='false';status.textContent='Comprobando disponibilidad y preparando tu solicitud…';
 try{
  const system='Modo de asistencia textual logística SIN WEB. No tienes acceso a fuentes ni información actual. No verifiques hechos, no inventes enlaces, citas, precios, tarifas, rutas, posiciones, plazos, legislación ni cifras actuales. Si el usuario solicita esos datos o asesoramiento normativo, indica que necesita Consulta Experto con fuentes disponibles. No realices acciones externas; el resultado es un texto orientativo. No incluyas fuentes. Responde en castellano. '+mode;
  const response=await gateway('generate',{prompt:system+'\n\nSolicitud del usuario:\n'+text,profile:operation.value==='concept'?'simple':'technical'});
  if(typeof response?.text!=='string'||!response.text.trim())throw Error('El proveedor no devolvió texto. Inténtalo más tarde.');
  result.textContent=response.text.trim();source.textContent=(typeof response.model==='string'?'Modelo: '+response.model+' · ':'')+'Sin fuentes web · contenido orientativo, no verificado';answer.hidden=false;status.textContent='Texto generado. Revísalo antes de utilizarlo.';
 }catch(error){status.dataset.error='true';status.textContent=typeof error?.message==='string'?error.message.slice(0,320):'No se pudo generar el texto. No existe una respuesta alternativa automática.';}
 finally{busy=false;consent.checked=false;refresh();}
});
