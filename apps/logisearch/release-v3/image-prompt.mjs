const presets={
 'Contenedores 3D':'Unmistakable ISO intermodal shipping containers: rectangular corrugated steel cargo boxes in red, teal and orange, with double cargo doors, vertical locking bars and corner castings. Isometric 3D product render, close framing, plain white studio background. Containers fill 80% of the image.',
 'Puerto nocturno':'A working maritime container terminal at night, with illuminated ship-to-shore cranes over a cargo ship and clear rows of steel intermodal shipping containers. Documentary composition.',
 'Avión de carga':'A commercial freighter aircraft on an airport apron, with its cargo door open and a loader lifting strapped air-cargo pallets. Clear full aircraft silhouette.',
 'Almacén robótico':'Inside a distribution warehouse: autonomous mobile robots visibly carrying parcels through shelving aisles, with clearly identifiable boxes and floor lanes.'
};
export function imageIdea(name){return presets[name]??name;}
export function imagePrompt(subject,style){
 const subjectText=String(subject??'').trim();
 if(!subjectText)return '';
 return (subjectText.slice(0,420)+(style?' Style: '+String(style).slice(0,40)+'.':'')).slice(0,500);
}
export function imageLabel(subject){return Object.keys(presets).find(key=>presets[key]===subject)??subject;}
