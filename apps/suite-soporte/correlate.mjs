// The caller supplies its clock. A shared pattern is not proof of a shared cause.
export function correlate(tickets, now){
  const groups=new Map();
  for(const row of tickets.filter(t=>t.site&&t.symptom&&t.workstation&&t.status!=='resolved'
    &&t.created>=now-900000&&t.created<=now).sort((a,b)=>a.created-b.created||a.id.localeCompare(b.id))){
    const key=[row.service,row.site,row.symptom].join('/');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(row);
  }
  const matches=[];
  for(const [key,rows] of groups){
    const stations=new Set(rows.map(t=>t.workstation.toLowerCase())).size;
    if(stations<2)continue;
    const {service,site,symptom}=rows[0];
    matches.push({key,service,site,symptom,stations,ticketIds:rows.map(t=>t.id),
      elapsedMinutes:Math.ceil((rows.at(-1).created-rows[0].created)/60000),rule:'known-site-service-symptom/15min-v1'});
  }
  return matches;
}
