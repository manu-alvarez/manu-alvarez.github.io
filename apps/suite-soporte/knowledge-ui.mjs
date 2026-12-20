import {catalog} from './catalog.mjs';
const $=s=>document.querySelector(s);
const h=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
function render(){
  const q=normalize($('#query').value.trim());
  const rows=catalog.filter(k=>normalize([k.id,k.title,k.tags,k.text,...k.codes].join(' ')).includes(q));
  $('#kb-status').textContent=rows.length+(rows.length===1?' procedimiento':' procedimientos');
  $('#knowledge').replaceChildren(...rows.map(k=>{
    const a=h('a',k.source.title);a.href=k.source.url.startsWith('/')?'../procedimientos.txt':k.source.url;
    const card=h('article','');card.className='card';card.id=k.id;card.tabIndex=-1;
    card.append(h('h2',k.title),h('p',k.text),a,h('small',' · ficha v'+k.source.version));return card;
  }));
}
function jump(){const id=location.hash.slice(1);const target=document.getElementById(id);if(target?.matches('#knowledge article')){target.focus({preventScroll:true});target.scrollIntoView({block:'start'});}}
$('#query').addEventListener('input',render);
window.addEventListener('hashchange',jump);
render();jump();
