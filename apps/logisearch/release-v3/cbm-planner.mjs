/** Deterministic non-stacking, axis-aligned loading plan. All geometry is in whole mm. */
const EPS=1e-8;
const meters=(value,label)=>{const n=Number(value);if(value===''||!Number.isFinite(n)||n<=0||n>100)throw Error(`${label}: introduce una medida válida.`);const mm=Math.round(n*1000);if(mm<100||Math.abs(n*1000-mm)>EPS)throw Error(`${label}: mínimo 0,10 m y precisión de 1 mm.`);return mm};
const positive=(v,label)=>{const n=Number(v);if(v===''||!Number.isFinite(n)||n<=0)throw Error(`${label}: introduce un valor positivo.`);return n};
export const DOOR_ESTIMATES={"20DC":[2.34,2.28],"40DC":[2.34,2.28],"40HC":[2.34,2.585],"20RF":[2.29,2.26],"40RH":[2.29,2.55],"20OT":[2.34,2.28],"40OT":[2.34,2.28]};
/** Search rows of homogeneous pallets in both axes; each row is packed without overlap. */
function bestStrips(L,W,A,B,doorWidth){
 let best={count:0,rectangles:[],method:'Sin colocación'};
 for(const axis of ['ancho','largo']){
  const across=axis==='ancho'?W:L, along=axis==='ancho'?L:W;
  const orientation=[{length:A,width:B},{length:B,width:A}].map(o=>({...o,thickness:axis==='ancho'?o.width:o.length,depth:axis==='ancho'?o.length:o.width,allowed:o.width<=doorWidth}));
  const [a,b]=orientation;
  for(let n=0;n<=(a.allowed?Math.floor(across/a.thickness):0);n++){
   const m=b.allowed?Math.floor((across-n*a.thickness)/b.thickness):0;
   const count=n*Math.floor(along/a.depth)+m*Math.floor(along/b.depth);
   if(count<=best.count)continue;
   const rectangles=[];let offset=0;
   for(const [o,k] of [[a,n],[b,m]])for(let row=0;row<k;row++){
    for(let i=0;i<Math.floor(along/o.depth);i++)rectangles.push({x:axis==='ancho'?i*o.depth:offset,y:axis==='ancho'?offset:i*o.depth,w:o.length,h:o.width,rotated:o.length!==A});
    offset+=o.thickness;
   }
   best={count,rectangles,method:`Tiras por ${axis}: ${n} de orientación ${A/1000} × ${B/1000} m, ${m} giradas`};
  }
 }
 return best;
}
export function planPallets(input){
 const L=meters(input.length,'Largo interior'),W=meters(input.width,'Ancho interior'),H=meters(input.height,'Alto interior'),A=meters(input.palletLength,'Largo pallet'),B=meters(input.palletWidth,'Ancho pallet'),Z=meters(input.loadedHeight,'Altura total pallet y carga'),DW=meters(input.doorWidth,'Ancho puerta'),DH=meters(input.doorHeight,'Alto puerta');
 const cbm=positive(input.cbm,'Volumen nominal'),payload=positive(input.payload,'Carga útil');
 const gross=input.grossWeight===undefined||input.grossWeight===''||input.grossWeight===null?null:positive(input.grossWeight,'Peso bruto unitario');
 const palletCbm=A*B*Z/1e9,volumeOnly=Math.floor(cbm/palletCbm+EPS),floor=bestStrips(L,W,A,B,DW);
 const heightFits=Z<=H&&Z<=DH,doorFits=Math.min(A,B)<=DW;
 const floorCount=heightFits&&doorFits?floor.count:0;
 const weightLimit=gross===null?null:Math.floor(payload/gross+EPS);
 const loadedCount=weightLimit===null?floorCount:Math.min(floorCount,weightLimit);
 const rectangles=heightFits&&doorFits?floor.rectangles:[];
 return {L,W,H,A,B,Z,palletCbm,volumeOnly,floorCount,loadedCount,weightLimit,rectangles,method:floor.method,heightFits,doorFits,gross,payload,loadedWeight:gross===null?null:loadedCount*gross,emptyCbm:Math.max(0,cbm-loadedCount*palletCbm),floorAreaUse:floorCount*A*B/(L*W),blocked:!heightFits?'La altura total supera el interior o el hueco de la puerta.':!doorFits?'El pallet es más ancho que el hueco de la puerta en ambas orientaciones.':floorCount===0?'Ninguna orientación cabe en la superficie interior.':null};
}
export function makeCbmPlanner(React,jsxRuntime,containers,pallets){
 const {useState,useEffect}=React,{jsx:h,jsxs:j}=jsxRuntime;
 const fmt=(n,d=2)=>n.toLocaleString('es-ES',{maximumFractionDigits:d});
 const option=(value,label)=>h('option',{value,children:label},value);
 const field=(label,value,onChange,attrs={})=>j('label',{className:'ls-cbm-field',children:[h('span',{children:label}),h('input',{type:'number',inputMode:'decimal',min:'0.1',step:'0.001',value,onChange:e=>onChange(e.target.value),...attrs})]});
 const metric=(label,value,description)=>j('div',{className:'ls-cbm-stat',children:[h('span',{children:label}),h('strong',{children:value}),h('small',{children:description})]});
 return function CbmPlanner(){
  useEffect(()=>{window.scrollTo({top:0,behavior:'auto'})},[]);
  const [code,setCode]=useState('40HC'),[type,setType]=useState(pallets[0].name),[customL,setCustomL]=useState('1.2'),[customW,setCustomW]=useState('0.8'),[height,setHeight]=useState('1.6'),[doorW,setDoorW]=useState(String(DOOR_ESTIMATES['40HC'][0])),[doorH,setDoorH]=useState(String(DOOR_ESTIMATES['40HC'][1])),[kg,setKg]=useState(''),[payload,setPayload]=useState('28600');
  const container=containers.find(c=>c.code===code),pallet=pallets.find(c=>c.name===type),[L,W,H]=container.internal.split(' x ').map(Number),[A,B]=type==='Personalizado'?[customL,customW]:pallet.dimensions.split(' x ').map(Number);
  function selectContainer(next){setCode(next);setDoorW(String(DOOR_ESTIMATES[next][0]));setDoorH(String(DOOR_ESTIMATES[next][1]));setPayload(String(containers.find(c=>c.code===next).maxPayload))}
  let plan,error;try{plan=planPallets({length:L,width:W,height:H,palletLength:A,palletWidth:B,loadedHeight:height,doorWidth:doorW,doorHeight:doorH,cbm:container.cbm,payload,grossWeight:kg})}catch(e){error=e.message}
  return j('section',{className:'ls-cbm-planner','aria-labelledby':'ls-cbm-title',children:[
   j('header',{children:[h('span',{className:'ls-cbm-eyebrow',children:'PLANIFICACIÓN LOCAL · SIN IA'}),h('h2',{id:'ls-cbm-title',children:'Calculadora CBM y distribución de pallets'}),h('p',{children:'Selecciona las dimensiones y comprueba una disposición viable en planta. No se presupone apilamiento.'})]}),
   j('div',{className:'ls-cbm-inputs',children:[
    j('div',{className:'ls-cbm-control',children:[h('h3',{children:'1. Contenedor'}),j('label',{className:'ls-cbm-field',children:[h('span',{children:'Tipo de contenedor'}),h('select',{value:code,onChange:e=>selectContainer(e.target.value),children:containers.map(c=>option(c.code,`${c.code} · ${c.cbm} m³`))})]}),h('p',{className:'ls-cbm-hint',children:`Interior orientativo ${L} × ${W} × ${H} m · carga útil ${fmt(container.maxPayload,0)} kg.`}),j('div',{className:'ls-cbm-pair',children:[field('Ancho puerta (m)',doorW,setDoorW),field('Alto puerta (m)',doorH,setDoorH)]}),field('Carga útil disponible (kg)',payload,setPayload,{min:'0.1',step:'1'}),h('small',{children:'Puerta y carga útil de referencia editables; comprueba la placa y ficha del equipo real. Open Top: se supone entrada por puerta, no por techo.'})]}),
    j('div',{className:'ls-cbm-control',children:[h('h3',{children:'2. Pallet y carga'}),j('label',{className:'ls-cbm-field',children:[h('span',{children:'Tipo de pallet'}),h('select',{value:type,onChange:e=>setType(e.target.value),children:pallets.map(p=>option(p.name,p.name==='Personalizado'?p.name:`${p.name} · ${p.dimensions.replace(' x ',' × ')} m`))})]}),type==='Personalizado'?j('div',{className:'ls-cbm-pair',children:[field('Largo pallet (m)',customL,setCustomL),field('Ancho pallet (m)',customW,setCustomW)]}):h('p',{className:'ls-cbm-hint',children:`Base ${A} × ${B} m. Sin sobresalientes.`}),field('Altura total con pallet (m)',height,setHeight),field('Peso bruto por pallet (kg) · opcional',kg,setKg,{min:'0.001',step:'0.1',placeholder:'Incluye embalaje y pallet'})]})
   ]}),
   error?h('p',{className:'ls-cbm-warning',role:'alert',children:error}):j('div',{className:'ls-cbm-result','aria-live':'polite',children:[
    h('h3',{children:'3. Distribución y capacidad'}),j('div',{className:'ls-cbm-stats',children:[metric('Volumen unitario',`${fmt(plan.palletCbm,3)} m³`,'Pallet + carga'),metric('Límite teórico por volumen',fmt(plan.volumeOnly,0),'No implica que quepan'),metric('Pallets viables en piso',fmt(plan.floorCount,0),'Una capa, sin apilar'),metric('Capacidad con peso',plan.weightLimit===null?'Sin verificar':fmt(plan.loadedCount,0),plan.weightLimit===null?'Añade peso bruto unitario':`${fmt(plan.loadedWeight,1)} / ${fmt(plan.payload,0)} kg`)]}),
    plan.blocked?h('p',{className:'ls-cbm-warning',role:'status',children:plan.blocked}):null,
    plan.weightLimit!==null&&plan.loadedCount<plan.floorCount?h('p',{className:'ls-cbm-warning',role:'status',children:'La carga útil limita la cantidad respecto de la distribución en piso.'}):null,
    j('figure',{className:'ls-cbm-figure',children:[h('svg',{viewBox:`-70 -70 ${plan.L+140} ${plan.W+140}`,role:'img','aria-label':`Planta del contenedor con ${plan.floorCount} posiciones sin solapamiento`,children:[h('rect',{x:0,y:0,width:plan.L,height:plan.W,fill:'#071317',stroke:'#76e3ed',strokeWidth:25}),...plan.rectangles.map((r,i)=>j('g',{children:[h('rect',{x:r.x,y:r.y,width:r.w,height:r.h,fill:i<plan.loadedCount?(r.rotated?'#15798b':'#14604f'):'#26343a',stroke:'#9cebf0',strokeWidth:12}),h('text',{x:r.x+r.w/2,y:r.y+r.h/2,fill:'#fff',textAnchor:'middle',dominantBaseline:'central',fontSize:Math.min(r.w,r.h)*.24,children:i+1})]},i))]}),h('figcaption',{children:`Planta a escala · ${plan.method} · ocupación geométrica ${fmt(plan.floorAreaUse*100,1)} %. ${plan.weightLimit!==null&&plan.loadedCount<plan.floorCount?'Las posiciones grises quedan fuera por peso; el plano no decide el reparto de carga.':''}`})]}),
    h('p',{className:'ls-cbm-hint',children:`Volumen libre nominal después de las ${plan.loadedCount} posiciones estimadas: ${fmt(plan.emptyCbm,2)} m³.${plan.weightLimit===null?' La cifra de peso no está comprobada.':''}`}),
    h('p',{className:'ls-cbm-hint',children:'Plan factible geométricamente entre las orientaciones y tiras comparadas; no garantiza el máximo absoluto ni la maniobra de carga. Confirma holguras, puertas reales, reparto de carga, límites de suelo/ejes, estiba y sujeción antes del transporte.'})
   ]})
  ]});
 }
}
