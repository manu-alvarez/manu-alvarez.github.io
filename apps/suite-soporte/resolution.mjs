const scenarios = Object.freeze({
  print: {
    title:'N1 · Trabajo bloqueado en una cola de pruebas',
    symptom:'Un documento ficticio se queda pendiente en el puesto PC-03.',
    source:'PRINT_QUEUE',
    diagnosis:'El trabajo ficticio está bloqueado. La impresora y la cola de control siguen operativas.',
    plan:'Retirar únicamente el trabajo ficticio bloqueado y volver a procesar la página de prueba.',
    failure:'La página de verificación sigue bloqueada. El agente revierte el cambio y escala a L2.',
    result:'La página de verificación sale; el resto de la cola se mantiene intacto.'
  },
  vpn: {
    title:'L2 · Incidencia VPN en una sede ficticia',
    symptom:'Dos puestos de Norte fallan con el mismo error. Centro conecta.',
    source:'L2_CHANGE',
    diagnosis:'El aviso de un cambio en el laboratorio coincide con dos fallos en Norte. El puesto de control en Centro conecta.',
    plan:'Restaurar el estado anterior del servicio ficticio en Norte y comprobar ambos puestos y el control.',
    failure:'Uno de los dos puestos sigue sin conectar. El agente revierte el cambio y deja el incidente abierto.',
    result:'Conexión verificada en los dos puestos de Norte; el control de Centro sigue operativo.'
  }
});
export const cases = Object.freeze(Object.keys(scenarios));
export function createResolution(id,{failCheck=false}={}){
  if(!Object.hasOwn(scenarios,id))throw new Error('Caso no admitido.');
  const scenario=scenarios[id];
  const initial=id==='vpn'?{'VPN Norte PC-01':false,'VPN Norte PC-02':false,'Control Centro':true}
    :{'Página de prueba':false,'Trabajo de otro usuario intacto':true};
  let checkState={...initial}, state='ready', repaired=false;
  const events=[];
  function track(action,text){events.push({action,text});}
  return {
    snapshot:()=>({id,...scenario,state,events:events.map(x=>({...x})),checks:Object.entries(checkState),repaired}),
    diagnose({plan='apply',source='Reglas del laboratorio'}={}){
      if(state!=='ready')throw new Error('El diagnóstico ya se ejecutó.');
      if(!['apply','observe'].includes(plan))throw new Error('Plan no permitido.');
      track('Diagnóstico · '+source,scenario.diagnosis);
      if(plan==='observe'){
        track('Decisión del agente','Falta evidencia. No propone aplicar cambios en este caso.');
        state='needs_evidence';return;
      }
      track('Plan propuesto',scenario.plan);state='awaiting_approval';
    },
    escalateWithoutChange(){
      if(state!=='needs_evidence')throw new Error('No hay un diagnóstico pendiente de evidencia.');
      track('Escalado','Se deja el caso abierto; no se ha aplicado ningún cambio.');
      state='escalated';
    },
    execute({approved=false}={}){
      if(state!=='awaiting_approval'||approved!==true)throw new Error('La acción requiere aprobación explícita.');
      track('Aprobación','Autorización para este cambio en el simulador.');
      for(const check of Object.keys(checkState))checkState[check]=true;
      if(failCheck)checkState[Object.keys(checkState)[id==='vpn'?1:0]]=false;
      repaired=true;
      track('Cambio aplicado',id==='vpn'?'Estado de servicio restaurado en el laboratorio.':'Solo se ha retirado el trabajo de prueba seleccionado.');
      state='awaiting_verification';
    },
    verify(){
      if(state!=='awaiting_verification')throw new Error('No hay un cambio pendiente de verificar.');
      const failed=Object.entries(checkState).filter(([,passed])=>!passed).map(([name])=>name);
      track('Comprobaciones',Object.entries(checkState).map(([name,passed])=>name+': '+(passed?'correcto':'fallo')).join(' · '));
      if(failed.length||!repaired){
        checkState={...initial};repaired=false;track('Verificación fallida y reversión',scenario.failure);state='escalated';return false;
      }
      track('Verificación superada',scenario.result);state='closure_available';return true;
    },
    close(){
      if(state!=='closure_available'||!repaired)throw new Error('No se puede cerrar sin verificación satisfactoria.');
      track('Cierre','Resolución simulada y verificada.');state='resolved';
    }
  };
}
