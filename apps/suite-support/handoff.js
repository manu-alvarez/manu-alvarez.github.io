'use strict';
window.SuiteHandoff=(()=>{
 const key='suite-soporte-handoff-v1', max=12;
 const catalog=Object.freeze({
  service:Object.freeze({vpn:'VPN',mail:'Correo',print:'Impresión'}),
  site:Object.freeze({north:'Norte',center:'Centro',south:'Sur'}),
  symptom:Object.freeze({timeout:'Tiempo de espera del túnel',auth:'Credenciales caducadas',sync:'Fallo de sincronización',print:'Trabajos pendientes'})
 });
 const options={vpn:['timeout','auth'],mail:['sync','auth'],print:['print']};
 function valid(x){
  return x&&typeof x.id==='string'&&/^[a-f0-9-]{36}$/i.test(x.id)&&Object.hasOwn(catalog.service,x.service)&&
   (x.site===null||Object.hasOwn(catalog.site,x.site))&&
   (x.symptom===null||options[x.service].includes(x.symptom));
 }
 const project=x=>({id:x.id,service:x.service,site:x.site,symptom:x.symptom});
 function read(){
  try{
   const data=JSON.parse(sessionStorage.getItem(key));
   return data?.version===1&&Array.isArray(data.tickets)?data.tickets.filter(valid).slice(0,max).map(project):[];
  }catch{return [];}
 }
 function send(x){
  if(!valid(x))throw new Error('Selecciona un servicio y valores de prueba válidos.');
  const current=read();
  if(current.length>=max&&!current.some(t=>t.id===x.id))throw new Error('La bandeja de Radar L2 está llena. Vacíala antes de enviar más tickets.');
  sessionStorage.setItem(key,JSON.stringify({version:1,tickets:[...current.filter(t=>t.id!==x.id),project(x)]}));
 }
 function clear(){sessionStorage.removeItem(key);}
 return Object.freeze({catalog,read,send,clear,symptoms:service=>options[service]||[]});
})();
