'use strict';
const field = document.getElementById('date');
const min = field.min, max = field.max;
const pretty = new Intl.DateTimeFormat('es-ES', {dateStyle:'full', timeZone:'UTC'});
const form = document.getElementById('dateform');
const err = document.getElementById('error');
let current;
function localToday() { const n=new Date(); return [String(n.getFullYear()).padStart(4,'0'),String(n.getMonth()+1).padStart(2,'0'),String(n.getDate()).padStart(2,'0')].join('-'); }
function render(value) {
  const d = new Date(value+'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value<min || value>max || !Number.isFinite(d.getTime()) || d.toISOString().slice(0,10)!==value) { err.textContent='Introduce una fecha válida.'; return; }
  current=d; field.value=value; err.textContent='';
  const kin=kinFromDate(d), seal=document.getElementById('seal');
  document.getElementById('kin').textContent=kin.num?`Kin ${kin.num}: ${SELLO_NOMBRES[kin.sello]} · ${TONO_NOMBRES[kin.tono]}`:'Hunab Ku · 29 de febrero';
  document.getElementById('readable').textContent=pretty.format(d);
  document.getElementById('reflection').textContent=kin.num?(reflexiones[kin.num]||'No hay reflexión para este Kin.'):'El 29 de febrero no se cuenta como Kin en esta app.';
  seal.hidden=!kin.sello;
  if(kin.sello){const i=kin.sello-1;seal.style.backgroundPosition=`${-(i%5)*120}px ${-Math.floor(i/5)*120}px`;}
  document.getElementById('prev').disabled=value===min;
  document.getElementById('next').disabled=value===max;
}
function step(n){const d=new Date(current);d.setUTCDate(d.getUTCDate()+n);render(d.toISOString().slice(0,10));}
form.addEventListener('submit',e=>{e.preventDefault();if(form.reportValidity())render(field.value);});
document.getElementById('prev').addEventListener('click',()=>step(-1));
document.getElementById('next').addEventListener('click',()=>step(1));
document.getElementById('today').addEventListener('click',()=>render(localToday()));
render(localToday());
