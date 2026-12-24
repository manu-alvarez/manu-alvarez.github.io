import {gateway} from './logisearch-gateway-client.js?verified=20261224-textonly';
const modes=Object.freeze({
 concept:'Explica el concepto de forma general, atemporal y pedagógica. Si pide verificación de hechos actuales, dilo y no inventes.',
 draft:'Redacta un borrador editable, marca datos desconocidos con [POR COMPLETAR] y no inventes hechos, empresas, citas ni cifras.',
 organize:'Ordena ideas o plantea un procedimiento orientativo. No presentes recomendaciones como normas obligatorias ni datos reales.'
});
const form=document.querySelector('#text-form'),input=document.querySelector('#prompt'),count=document.querySelector('#count'),operation=document.querySelector('#operation'),submit=document.querySelector('#submit'),status=document.querySelector('#status'),answer=document.querySelector('#answer'),result=document.querySelector('#result');
input.addEventListener('input',()=>{count.textContent=input.value.length+' / 2500'});
form.addEventListener('submit',async e=>{
 e.preventDefault();const text=input.value.trim(),mode=modes[operation.value];
 if(!text||!mode||text.length>2500||submit.disabled)return;
 submit.disabled=true;answer.hidden=true;result.textContent='';status.dataset.error='false';status.textContent='Comprobando disponibilidad y preparando tu solicitud…';
 try{
  const prompt='Modo de asistencia textual logística SIN WEB. No tienes acceso a fuentes ni información actual. No verifiques hechos, no inventes enlaces, citas, precios, tarifas, rutas, posiciones, plazos, legislación ni cifras actuales. Si el usuario solicita esos datos o asesoramiento normativo, indica que necesita Consulta Experto con fuentes disponibles. No realices acciones externas; el resultado es un texto orientativo. No incluyas fuentes. Responde en castellano. '+mode+'\n\nSolicitud del usuario:\n'+text;
  const response=await gateway('generate',{prompt});
  if(typeof response?.text!=='string'||!response.text.trim())throw Error('El proveedor no devolvió texto. Inténtalo más tarde.');
  result.textContent=response.text.trim();answer.hidden=false;status.textContent='Texto generado. Revísalo antes de utilizarlo.';
 }catch(error){status.dataset.error='true';status.textContent=typeof error?.message==='string'?error.message.slice(0,320):'No se pudo generar el texto. No existe una respuesta alternativa automática.';}
 finally{submit.disabled=false;}
});
