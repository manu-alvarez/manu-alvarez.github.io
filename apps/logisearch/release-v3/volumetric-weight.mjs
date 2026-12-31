// Device-only, no provider rates or network. All factors are user inputs.
const metres={mm:0.001,cm:0.01,m:1,in:0.0254};
function number(value,label,{min=0,max=1e9,integer=false}={}){
 const raw=typeof value==='number'?String(value):String(value??'').trim();
 if(!/^\d+(?:[.,]\d+)?$/.test(raw))throw Error(label+': introduce un número válido.');
 const n=Number(raw.replace(',','.'));
 if(!Number.isFinite(n)||n<=min||n>max||integer&&!Number.isSafeInteger(n))throw Error(label+': valor fuera de rango.');
 return n;
}
export function calculateVolumetric({length,width,height,unit='cm',pieces,mass,factor,factorUnit='divisor'}){
 if(!Object.hasOwn(metres,unit)||!['density','divisor'].includes(factorUnit))throw Error('Unidad no válida.');
 const m=metres[unit],l=number(length,'Largo',{max:1000/m}),w=number(width,'Ancho',{max:1000/m}),h=number(height,'Alto',{max:1000/m});
 const count=number(pieces,'Bultos',{max:100000,integer:true}),actualPer=number(mass,'Peso real por bulto',{max:1e7}),f=number(factor,'Factor',{max:1e8});
 const volumePer=l*m*w*m*h*m,volume=volumePer*count,actual=actualPer*count,density=factorUnit==='density'?f:1e6/f,volumetric=volume*density;
 const chargeable=Math.max(actual,volumetric);
 if(![volume,actual,volumetric,chargeable,density].every(n=>Number.isFinite(n)&&n<=1e15))throw Error('Resultado fuera de rango.');
 return {volume,actual,volumetric,chargeable,density};
}
